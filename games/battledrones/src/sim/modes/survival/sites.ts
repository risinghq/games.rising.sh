import { BUILDINGS } from "../../balance";
import { worldPick } from "../../rand";
import type { Building, World } from "../../types";
import { buildingCenter, dist, passable } from "../../world";
import { SURVIVAL } from "./config";
import type { SpawnSite } from "../../survival-types";

const COMPASS = [
  { dir: "north-west", ax: 0, ay: 0 },
  { dir: "north", ax: 0.5, ay: 0 },
  { dir: "north-east", ax: 1, ay: 0 },
  { dir: "east", ax: 1, ay: 0.5 },
  { dir: "south-east", ax: 1, ay: 1 },
  { dir: "south", ax: 0.5, ay: 1 },
  { dir: "south-west", ax: 0, ay: 1 },
  { dir: "west", ax: 0, ay: 0.5 },
];

/** Ground tiles reachable from around a building (8-way, no corner cutting). */
function groundReach(w: World, from: Building): Uint8Array {
  const W = w.width;
  const seen = new Uint8Array(W * w.height);
  const queue: number[] = [];
  const size = BUILDINGS[from.kind].size;
  for (let dy = -1; dy <= size; dy++)
    for (let dx = -1; dx <= size; dx++) {
      const x = from.tx + dx;
      const y = from.ty + dy;
      if (!passable(w, x, y, "ground") || seen[y * W + x]) continue;
      seen[y * W + x] = 1;
      queue.push(y * W + x);
    }
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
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
        queue.push(ni);
      }
  }
  return seen;
}

/** Map-edge entry points far from the HQ, each snapped to reachable ground. */
export function computeSites(w: World, hq: Building): SpawnSite[] {
  const c = buildingCenter(hq);
  const reach = groundReach(w, hq);
  const out: SpawnSite[] = [];
  for (const k of COMPASS) {
    const ax = k.ax * w.width;
    const ay = k.ay * w.height;
    if (
      dist(ax, ay, c.x, c.y) <
      SURVIVAL.siteMinDist * Math.max(w.width, w.height)
    )
      continue;
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let ty = 1; ty < w.height - 1; ty++)
      for (let tx = 1; tx < w.width - 1; tx++) {
        if (!reach[ty * w.width + tx]) continue;
        const d = dist(tx + 0.5, ty + 0.5, ax, ay);
        if (d < bestD) {
          bestD = d;
          best = { x: tx + 0.5, y: ty + 0.5 };
        }
      }
    if (!best || bestD > 10) continue;
    out.push({
      x: best.x,
      y: best.y,
      ax: Math.min(w.width - 1.5, Math.max(1.5, ax)),
      ay: Math.min(w.height - 1.5, Math.max(1.5, ay)),
      dir: k.dir,
    });
  }
  return out;
}

/** Spawn site index for wave n (never the same edge twice in a row). */
export function waveSite(w: World, n: number): number {
  const m = w.survival?.sites.length ?? 0;
  if (m <= 1) return 0;
  let prev = -1;
  let site = 0;
  for (let k = 1; k <= n; k++) {
    site = worldPick(w, m, "wave-site", k);
    if (site === prev)
      site = (site + 1 + worldPick(w, m - 1, "wave-site-alt", k)) % m;
    prev = site;
  }
  return site;
}
