import { Terrain } from "../../sim/types";
import { bridgeRuns, type BridgeRun } from "../three/terrain/bridges";
import { noiseTable } from "./noise";

const ROCK = Terrain.Rock;
const WATER = Terrain.Water;
const BRIDGE = Terrain.Bridge;
const SHALLOWS = Terrain.Shallows;
const DEEP = Terrain.Deep;

const isLiquid = (t: number) =>
  t === WATER || t === DEEP || t === SHALLOWS || t === BRIDGE;

export interface Fields {
  T: Float32Array;
  /** Signed distance to the nearest shore, tile centres: + into liquid (depth), − onto land. */
  sd: Float32Array;
  /** Height inside rock (tiles from its edge, 0 off rock). */
  rh: Float32Array;
  /** Domain-warp strength: none on bridges (straight decks), a little beside them. */
  amp: Float32Array;
  /** Bridge deck runs along x (1) or y (0). */
  horiz: Uint8Array;
  /** The slanted bridge whose straight deck may reach over this tile (an index into `runs`), or −1. */
  deck: Int32Array;
  runs: BridgeRun[];
  /** The tile and its 8 neighbours are one terrain (nothing to blend). */
  same: Uint8Array;
  /** Bit 1: near a shore (the shore field varies); bit 2: rock up-left (it may cast a shadow). */
  near: Uint8Array;
}

const fieldCache = new WeakMap<Uint8Array, Map<string, Fields>>();

/** Multi-source BFS (8-connected) from every tile where `src` is false into the tiles where `inside` holds. */
function distInside(
  grid: Uint8Array,
  S: number,
  inside: (t: number) => boolean,
  cap: number,
): Float32Array {
  const d = new Float32Array(S * S);
  const q: number[] = [];
  for (let i = 0; i < S * S; i++) {
    if (!inside(grid[i]!)) continue;
    const x = i % S;
    const y = (i - x) / S;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
        if (!inside(grid[ny * S + nx]!)) {
          edge = true;
          break;
        }
      }
    if (edge) {
      d[i] = 1;
      q.push(i);
    }
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % S;
    const y = (i - x) / S;
    if (d[i]! >= cap) continue;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
        const k = ny * S + nx;
        if (d[k] === 0 && inside(grid[k]!)) {
          d[k] = d[i]! + 1;
          q.push(k);
        }
      }
  }
  // tiles with no edge in reach (a map of one terrain) sit at the cap
  for (let i = 0; i < S * S; i++)
    if (inside(grid[i]!) && d[i] === 0) d[i] = cap;
  return d;
}

export function fields(grid: Uint8Array, S: number, seed: number): Fields {
  let m = fieldCache.get(grid);
  if (!m) fieldCache.set(grid, (m = new Map()));
  const key = `${S}:${seed}`;
  const hit = m.get(key);
  if (hit) return hit;
  const wet = distInside(grid, S, isLiquid, 10);
  const dry = distInside(grid, S, (t) => !isLiquid(t), 10);
  const sd = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++)
    sd[i] = isLiquid(grid[i]!) ? wet[i]! - 0.5 : 0.5 - dry[i]!;
  const rh = distInside(grid, S, (t) => t === ROCK, 6);
  for (let i = 0; i < S * S; i++) if (grid[i] !== ROCK) rh[i] = 0;
  const amp = new Float32Array(S * S).fill(1);
  const horiz = new Uint8Array(S * S);
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= S || y >= S ? -1 : grid[y * S + x]!;
  const holds = (t: number) => t === BRIDGE || (t >= 0 && !isLiquid(t));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (grid[y * S + x] !== BRIDGE) continue;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < S && ny < S)
            amp[ny * S + nx] = Math.min(amp[ny * S + nx]!, 0.15);
        }
      const ax = +holds(at(x - 1, y)) + +holds(at(x + 1, y));
      const ay = +holds(at(x, y - 1)) + +holds(at(x, y + 1));
      horiz[y * S + x] = ax >= ay ? 1 : 0;
    }
  for (let i = 0; i < S * S; i++) if (grid[i] === BRIDGE) amp[i] = 0;
  // a diagonal bridge is one straight deck, as the 3D one is, over its stair-stepped tiles and their
  // corners (the river runs on round it)
  const { runs } = bridgeRuns(grid, S, S);
  const deck = new Int32Array(S * S).fill(-1);
  runs.forEach((r, k) => {
    if (!r.slant) return;
    for (const i of r.tiles)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (i % S) + dx;
          const ny = Math.floor(i / S) + dy;
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < S &&
            ny < S &&
            (deck[ny * S + nx]! < 0 || grid[ny * S + nx] === BRIDGE)
          )
            deck[ny * S + nx] = k;
        }
  });
  const same = new Uint8Array(S * S);
  const near = new Uint8Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const k = y * S + x;
      let eq = 1;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const t = at(
            Math.min(S - 1, Math.max(0, x + dx)),
            Math.min(S - 1, Math.max(0, y + dy)),
          );
          if (t !== grid[k] || t === BRIDGE) eq = 0;
        }
      same[k] = eq;
      // liquids always read their depth; land only within reach of a shore
      let nb = isLiquid(grid[k]!) || sd[k]! > -2.6 ? 1 : 0;
      for (let dy = -2; dy <= 1; dy++)
        for (let dx = -2; dx <= 1; dx++)
          if (at(x + dx, y + dy) === ROCK) nb |= 2;
      near[k] = nb;
    }
  const f: Fields = {
    T: noiseTable(seed),
    sd,
    rh,
    amp,
    horiz,
    deck,
    runs,
    same,
    near,
  };
  m.set(key, f);
  return f;
}
