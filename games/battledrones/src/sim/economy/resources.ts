import { type Faction, type World } from "../types";
import { isResource, passable, sideFrame, tileIndex } from "../world";
import { hypot } from "../fmath";
import { QUARTER, turnVec } from "../sides";

/**
 * Find the closest scrap/crystal tile with anything remaining, or null.
 * Ties go by scan order, run in `faction`'s own frame (see sideFrame).
 */
export function nearestScrapTile(
  w: World,
  x: number,
  y: number,
  faction?: Faction,
): { x: number; y: number } | null {
  const fr = sideFrame(w, faction);
  const p = fr.toFrame({ x, y });
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let fy = 0; fy < w.height; fy++)
    for (let fx = 0; fx < w.width; fx++) {
      const [tx, ty] = fr.tile(fx, fy, 1);
      if (!isResource(w, tileIndex(w, tx, ty))) continue;
      const d = hypot(fx + 0.5 - p.x, fy + 0.5 - p.y);
      if (d < bestD) {
        bestD = d;
        best = { x: tx, y: ty };
      }
    }
  return best;
}

/**
 * Nearest resource tile a ground unit at (x, y) can actually drive to,
 * by breadth-first search over passable tiles (8-way, no corner cutting).
 * Straight-line distance is fooled by rivers and rock-locked tiles.
 * `accept` (optional) skips fields it turns down (the AI keeps to its own
 * side of an island map's bridges).
 */
export function nearestReachableResource(
  w: World,
  x: number,
  y: number,
  faction?: Faction,
  accept?: (tx: number, ty: number) => boolean,
): { x: number; y: number } | null {
  const W = w.width;
  // neighbour order in the side's own frame: red's BFS is blue's, turned 180° (green's and purple's a quarter turn)
  const q = faction ? QUARTER[faction] : 0;
  const start = tileIndex(w, Math.floor(x), Math.floor(y));
  if (start < 0 || start >= W * w.height) return null;
  const seen = new Uint8Array(W * w.height);
  const queue = new Int32Array(W * w.height);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const cur = queue[head++]!;
    if (isResource(w, cur) && (!accept || accept(cur % W, Math.floor(cur / W))))
      return { x: cur % W, y: Math.floor(cur / W) };
    const cx = cur % W;
    const cy = Math.floor(cur / W);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const [dx, dy] = turnVec(q, j, i);
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!passable(w, nx, ny, "ground")) continue;
        if (
          dx !== 0 &&
          dy !== 0 &&
          (!passable(w, cx + dx, cy, "ground") ||
            !passable(w, cx, cy + dy, "ground"))
        )
          continue;
        const ni = ny * W + nx;
        if (seen[ni]) continue;
        seen[ni] = 1;
        queue[tail++] = ni;
      }
  }
  return null;
}
