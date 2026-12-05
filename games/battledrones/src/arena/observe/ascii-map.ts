import { BUILDINGS } from "../../sim/balance";
import { Terrain, type Faction, type World } from "../../sim/types";
import { frameOf } from "../frame";

// ------------------------------------------------------------- ASCII maps ---

/** Terrain enum → character (tools/export-maps.ts, with open sea as "_"). */
export const TERRAIN_CHARS = ".#$~=:T*H,_";

export const TERRAIN_LEGEND =
  ". ground  # rock  $ scrap field  * crystal field (richer)  ~ water (lava on volcanic maps)  _ open sea  = road  H bridge  , shallows (ford)  : rough ground  T woods";

/** A column ruler for an ASCII map whose column c shows tile c × scale. */
function ruler(cols: number, scale: number, pad: number): string[] {
  let tens = "";
  for (let c = 0; c < cols; c++) {
    const x = c * scale;
    if (x % 10 === 0 && tens.length <= c) tens = tens.padEnd(c) + String(x);
  }
  const lines = [" ".repeat(pad) + tens];
  if (scale === 1) {
    let units = "";
    for (let c = 0; c < cols; c++) units += String(c % 10);
    lines.push(" ".repeat(pad) + units);
  }
  return lines;
}

/**
 * The whole map at the start, in `side`'s frame: terrain, both HQs (the
 * enemy's is the mirror of yours: public), and the Uplinks. Maps wider than
 * 64 tiles are drawn at half size (each character is 2×2 tiles: resources
 * win, then the commonest terrain).
 */
export function asciiMap(
  w: World,
  side: Faction,
): { text: string; scale: number } {
  const fr = frameOf(w, side);
  const scale = w.width > 64 ? 2 : 1;
  const cols = Math.ceil(w.width / scale);
  const rows = Math.ceil(w.height / scale);
  const mark = new Map<number, string>();
  const key = (c: number, r: number) => r * 4096 + c;
  for (const b of w.buildings.values()) {
    if (b.kind !== "hq") continue;
    const size = BUILDINGS.hq.size;
    const [fx, fy] = fr.topLeft("hq", b.tx, b.ty);
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++)
        mark.set(
          key(Math.floor((fx + dx) / scale), Math.floor((fy + dy) / scale)),
          b.faction === side ? "@" : "&",
        );
  }
  for (const l of w.objectives.uplinks) {
    const [fx, fy] = fr.tile(l.x, l.y);
    mark.set(key(Math.floor(fx / scale), Math.floor(fy / scale)), "U");
  }
  const pad = String((rows - 1) * scale).length + 1;
  const out = ruler(cols, scale, pad);
  for (let r = 0; r < rows; r++) {
    let line = String(r * scale).padStart(pad - 1) + " ";
    for (let c = 0; c < cols; c++) {
      const m = mark.get(key(c, r));
      if (m) {
        line += m;
        continue;
      }
      const counts = new Map<number, number>();
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const fx = c * scale + dx;
          const fy = r * scale + dy;
          if (fx >= w.width || fy >= w.height) continue;
          const [tx, ty] = fr.worldTile(fx, fy);
          const t = w.terrain[ty * w.width + tx]!;
          counts.set(t, (counts.get(t) ?? 0) + 1);
        }
      let best = Terrain.Ground as number;
      let bestN = -1;
      for (const [t, n] of counts) if (n > bestN) [best, bestN] = [t, n];
      if (counts.has(Terrain.Crystal)) best = Terrain.Crystal;
      else if (counts.has(Terrain.Scrap)) best = Terrain.Scrap;
      line += TERRAIN_CHARS[best] ?? "?";
    }
    out.push(line);
  }
  return { text: out.join("\n"), scale };
}
