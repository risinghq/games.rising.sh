// Scrap fields: clusters, what is left, the nearest tile.
import { ECONOMY, TICK_RATE } from "../../balance";
import { Terrain, type Faction, type World } from "../../types";
import { dist, isResource, sideFrame, tileIndex } from "../../world";
import { type Memo, type P } from "./memory";

export interface Cluster {
  /** Tile indices, in the side's frame order. */
  tiles: number[];
  /** Scrap left (crystal at its worth). */
  value: number;
  /** Centre (world), and the same in the side's own frame (for ties). */
  c: P;
  key: P;
}

/**
 * The map's resource fields as clusters (tiles a gap of one tile apart join
 * up), found and summed in the side's own frame so red's are blue's mirror
 * image to the last bit.
 */
export function fieldClusters(w: World, faction: Faction, m: Memo): Cluster[] {
  if (m.clusters && w.tick - m.clusters.tick < 5 * TICK_RATE)
    return m.clusters.list;
  const fr = sideFrame(w, faction);
  const W = w.width;
  const H = w.height;
  const seen = new Uint8Array(W * H);
  const idx = (fx: number, fy: number) => {
    const [tx, ty] = fr.tile(fx, fy, 1);
    return ty * W + tx;
  };
  const list: Cluster[] = [];
  for (let fy = 0; fy < H; fy++)
    for (let fx = 0; fx < W; fx++) {
      const i0 = idx(fx, fy);
      if (seen[i0] || !isResource(w, i0)) continue;
      seen[i0] = 1;
      const queue: [number, number][] = [[fx, fy]];
      const tiles: number[] = [];
      let v = 0;
      let sx = 0;
      let sy = 0;
      for (let q = 0; q < queue.length; q++) {
        const [cx, cy] = queue[q]!;
        const i = idx(cx, cy);
        tiles.push(i);
        const left =
          w.scrap[i]! *
          (w.terrain[i] === Terrain.Crystal ? ECONOMY.crystalValue : 1);
        v += left;
        sx += (cx + 0.5) * left;
        sy += (cy + 0.5) * left;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const ni = idx(nx, ny);
            if (seen[ni] || !isResource(w, ni)) continue;
            seen[ni] = 1;
            queue.push([nx, ny]);
          }
      }
      if (v <= 0) continue;
      const key = { x: sx / v, y: sy / v };
      list.push({ tiles, value: v, c: fr.toWorld(key), key });
    }
  m.clusters = { tick: w.tick, list };
  return list;
}

/** Scrap left in the field tiles within `r` of a point (crystal at its worth). */
export function fieldLeft(w: World, p: P, r: number): number {
  let v = 0;
  const x0 = Math.max(0, Math.floor(p.x - r));
  const x1 = Math.min(w.width - 1, Math.floor(p.x + r));
  const y0 = Math.max(0, Math.floor(p.y - r));
  const y1 = Math.min(w.height - 1, Math.floor(p.y + r));
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      const i = ty * w.width + tx;
      if (isResource(w, i) && dist(tx + 0.5, ty + 0.5, p.x, p.y) <= r)
        v +=
          w.scrap[i]! *
          (w.terrain[i] === Terrain.Crystal ? ECONOMY.crystalValue : 1);
    }
  return v;
}

/** The field tile nearest a point (a harvest order's target), or null. */
export function nearestFieldTile(
  w: World,
  faction: Faction,
  p: P,
  r: number,
): P | null {
  const fr = sideFrame(w, faction);
  const q = fr.toFrame(p);
  let best: P | null = null;
  let bestD = Infinity;
  const R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const fx = Math.floor(q.x) + dx;
      const fy = Math.floor(q.y) + dy;
      if (fx < 0 || fy < 0 || fx >= w.width || fy >= w.height) continue;
      const [tx, ty] = fr.tile(fx, fy, 1);
      if (!isResource(w, tileIndex(w, tx, ty))) continue;
      const d = dist(fx + 0.5, fy + 0.5, q.x, q.y);
      if (d > r || d >= bestD) continue;
      bestD = d;
      best = { x: tx + 0.5, y: ty + 0.5 };
    }
  return best;
}
