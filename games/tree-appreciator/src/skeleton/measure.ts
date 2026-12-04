import type { Tree } from "../types.js";
import { RNG, V3, clamp, lerp, smooth } from "../util.js";
import { computeFluff } from "./leaves.js";

const _t1 = new V3();

/**
 * Measures a finished tree: bounds, crown, the growth timeline and each leaf's
 * and fruit's reveal time and shading.
 */
export function finalizeTree(T: Tree, seed: number): void {
  const r = new RNG(seed);
  // bounds
  const min = new V3(1e9, 1e9, 1e9),
    max = new V3(-1e9, -1e9, -1e9);
  let hw = 0;
  for (const b of T.branches)
    for (const p of b.pts) {
      min.min(p);
      max.max(p);
      hw = Math.max(hw, Math.hypot(p.x, p.z));
    }
  for (const l of T.leaves) {
    const e = l.s * 0.8;
    min.x = Math.min(min.x, l.p.x - e);
    min.y = Math.min(min.y, l.p.y - e);
    min.z = Math.min(min.z, l.p.z - e);
    max.x = Math.max(max.x, l.p.x + e);
    max.y = Math.max(max.y, l.p.y + e);
    max.z = Math.max(max.z, l.p.z + e);
    hw = Math.max(hw, Math.hypot(l.p.x, l.p.z) + e);
  }
  T.bounds = { min, max };
  T.H = max.y + 0.1;
  T.cx = (min.x + max.x) / 2;
  T.cz = (min.z + max.z) / 2;
  hw = 0;
  for (const b of T.branches)
    for (const p of b.pts)
      hw = Math.max(hw, Math.hypot(p.x - T.cx, p.z - T.cz));
  for (const l of T.leaves)
    hw = Math.max(hw, Math.hypot(l.p.x - T.cx, l.p.z - T.cz) + l.s * 0.8);
  // crown centre / radius
  const cc = new V3();
  let n = 0;
  const src = T.leaves.length
    ? T.leaves.map((l) => l.p)
    : T.branches
        .filter((b) => b.level >= 1)
        .map((b) => b.pts[b.pts.length - 1]);
  for (const p of src) {
    cc.add(p);
    n++;
  }
  if (n) cc.multiplyScalar(1 / n);
  else cc.set(0, T.H * 0.6, 0);
  T.crownC = cc;
  let rh = 0,
    rv = 0;
  const dists = src
    .map((p) => Math.hypot(p.x - cc.x, p.z - cc.z))
    .sort((a, b) => a - b);
  rh = dists.length ? dists[Math.floor(dists.length * 0.92)] : 2;
  const dv = src.map((p) => Math.abs(p.y - cc.y)).sort((a, b) => a - b);
  rv = dv.length ? dv[Math.floor(dv.length * 0.92)] : 2;
  T.crownR = Math.max(1.5, rh);
  T.crownRv = Math.max(1.0, rv);
  T.halfW = hw + 0.15;
  // growth timeline normalisation
  let maxT = 0;
  for (const b of T.branches) maxT = Math.max(maxT, b.t1);
  const sc = 0.74 / maxT;
  for (const b of T.branches) {
    b.t0 *= sc;
    b.t1 *= sc;
  }
  let ly0 = 1e9,
    ly1 = -1e9;
  for (const l of T.leaves) {
    ly0 = Math.min(ly0, l.p.y);
    ly1 = Math.max(ly1, l.p.y);
  }
  for (const l of T.leaves) {
    const b = T.branches[l.branch];
    l.lt = clamp(lerp(b.t0, b.t1, l.t) + 0.05 + r.range(0, 0.14), 0, 0.95);
    const rel = _t1.copy(l.p).sub(cc);
    rel.y *= T.crownR / T.crownRv;
    const dist = rel.length() / T.crownR;
    computeFluff(T, l);
    const hf = ly1 > ly0 ? (l.p.y - ly0) / (ly1 - ly0) : 0.5;
    l.ao = clamp(0.62 + 0.32 * smooth(0.1, 1.05, dist) + 0.12 * hf, 0.6, 1.06);
  }
  for (const f of T.fruits) {
    const b = T.branches[f.branch];
    f.t = clamp(b.t1 + 0.12, 0, 0.97);
  }
}
