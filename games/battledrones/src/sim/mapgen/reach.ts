import { clearBase } from "../maps/terrain";
import { Terrain } from "../types";
import type { GrowContext } from "./context";
import { C, G, S, WET, isGround } from "./geometry";

/** Ground distances from each HQ, which place everything else. */
export interface Reach {
  /** From blue's HQ tile (-1: unreachable). */
  blue: Int32Array;
  /** From red's HQ tile: blue's field read from the other end. */
  red: Int32Array;
  /** The ground path length between the two HQs. */
  path: number;
  redTile: number;
}

/** Ground BFS distances (4-neighbour, so any 4-path is a real path) from a tile; -1 unreachable. */
function flood(g: Uint8Array, from: number): Int32Array {
  const d = new Int32Array(g.length).fill(-1);
  if (!isGround(g[from]!)) return d;
  const q = new Int32Array(g.length);
  let h = 0;
  let n = 0;
  q[n++] = from;
  d[from] = 0;
  while (h < n) {
    const i = q[h++]!;
    const x = i % S;
    const y = (i / S) | 0;
    for (const j of [
      x > 0 ? i - 1 : -1,
      x < S - 1 ? i + 1 : -1,
      y > 0 ? i - S : -1,
      y < S - 1 ? i + S : -1,
    ])
      if (j >= 0 && d[j]! < 0 && isGround(g[j]!)) {
        d[j] = d[i]! + 1;
        q[n++] = j;
      }
  }
  return d;
}

/**
 * Measure the ground between the HQs. With no path, null; unless `force`,
 * which carves a bridged corridor down the HQ diagonal so every id yields a map.
 */
export function measureReach(
  { w, def, p, bc }: GrowContext,
  force: boolean,
): Reach | null {
  const blueTile = Math.floor(bc[1]) * S + Math.floor(bc[0]);
  const redTile = S * S - 1 - blueTile;
  clearBase(w, def);
  let blue = flood(w.terrain, blueTile);
  if (blue[redTile]! < 0) {
    if (!force) return null;
    p.stroke([bc, [C, C]], 3, Terrain.Bridge, 0, WET);
    p.stroke([bc, [C, C]], 3, G, 0, [Terrain.Rock]);
    clearBase(w, def);
    blue = flood(w.terrain, blueTile);
  }
  const red = new Int32Array(blue.length);
  for (let i = 0; i < blue.length; i++) red[i] = blue[blue.length - 1 - i]!;
  return { blue, red, path: blue[redTile]!, redTile };
}
