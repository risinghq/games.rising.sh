import type * as THREE from "three";
import { SHAPES } from "../data.js";
import type { Branch, Tree } from "../types.js";
import { DEG, RNG, TAU, V3, clamp, lerp, smooth } from "../util.js";
import { addLeaves } from "./leaves.js";
import { perpBasis, sampleRad, sampleSpine } from "./spine.js";

/** Where and how one branch starts. */
interface BranchPlan {
  level: number;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  length: number;
  radius: number;
  parent: number;
  attachT: number;
  seed: number;
  forkDepth: number;
  t0: number;
}

export function growBranch(T: Tree, b: BranchPlan): Branch {
  const spec = T.spec,
    L = b.level,
    P = L === 0 ? spec.trunk : spec.levels[L - 1];
  const r = new RNG(b.seed);
  const fork = L === 0 && b.forkDepth === 0 ? spec.fork : null;
  const forks =
    !!fork && (T.opts.forceFork || (!T.opts.noFork && r.chance(fork.chance)));
  const n = P.sections || 6;
  const pts = [],
    rads = [];
  const p = b.origin.clone(),
    d = b.dir.clone().normalize(),
    w = new V3();
  const seg = b.length / n;
  const tip =
    (L === 0 ? (forks ? P.forkTip : b.forkDepth ? 0.12 : P.tip) : P.tip) ?? 0.3;
  for (let i = 0; i <= n; i++) {
    pts.push(p.clone());
    const t = i / n;
    let rr = b.radius * (1 - (1 - tip) * Math.pow(t, P.taperExp || 1));
    if (L === 0 && b.forkDepth === 0) {
      if (P.flare) rr *= 1 + P.flare * Math.exp(-t * 13);
      if (P.bottle)
        rr *=
          1 +
          P.bottle * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) -
          P.bottle * 0.6 * smooth(0.55, 1, t);
    }
    rads.push(Math.max(rr, 0.012));
    if (i === n) break;
    const g = P.gnarl || 0;
    w.x += r.range(-g, g);
    w.y += r.range(-g, g) * 0.4;
    w.z += r.range(-g, g);
    w.multiplyScalar(0.58);
    d.add(w);
    if (P.tropism) d.y += P.tropism;
    if (P.seek && T.canopyY) d.y += P.seek * clamp(T.canopyY - p.y, -1.6, 1.6);
    if (P.flat) d.y *= 1 - P.flat * 0.35;
    if (P.windBias) d.addScaledVector(T.windBias, P.windBias * 0.1);
    d.normalize();
    p.addScaledVector(d, seg);
  }
  const speed = 6.5;
  const br = {
    id: T.branches.length,
    level: L,
    parent: b.parent,
    attachT: b.attachT,
    pts,
    rads,
    length: b.length,
    children: [],
    seed: b.seed,
    forkDepth: b.forkDepth,
    t0: b.t0,
    t1: b.t0 + (b.length / speed) * (L === 0 ? 1.15 : 1),
    leafy: false,
  };
  T.branches.push(br);
  if (b.parent >= 0) T.branches[b.parent].children.push(br.id);

  // children
  if (L < spec.levels.length) {
    const C = spec.levels[L];
    const end = C.end != null ? C.end : 1;
    const placements = [];
    if (C.whorl) {
      const nW = r.ri(C.whorl.n);
      for (let wI = 0; wI < nW; wI++) {
        const tt = clamp(
          lerp(C.start, end, (wI + r.range(-0.18, 0.18)) / Math.max(1, nW - 1)),
          C.start,
          end,
        );
        const m = r.ri(C.whorl.per),
          az0 = r.range(0, TAU);
        for (let j = 0; j < m; j++)
          placements.push({
            t: tt,
            az: az0 + (j * TAU) / m + r.range(-0.22, 0.22),
          });
      }
    } else {
      let count = r.ri(C.count ?? 0);
      if (L === 0 && b.forkDepth === 1)
        count = Math.max(
          2,
          Math.round(count * clamp(b.length / T.trunkLen, 0.35, 1)),
        );
      else if (L > 0)
        count = Math.max(
          1,
          Math.round(count * clamp(b.length / T.expLen[L], 0.35, 1.25)),
        );
      if (L === 0 && b.forkDepth === 0 && T.opts.boughCount)
        count = T.opts.boughCount;
      let az = r.range(0, TAU);
      for (let k = 0; k < count; k++) {
        az += 2.39996 + r.range(-0.4, 0.4);
        placements.push({
          t: lerp(C.start, end, (k + r.range(0.2, 0.8)) / count),
          az,
        });
      }
    }
    const P0 = new V3(),
      Tg = new V3(),
      N = new V3(),
      B = new V3(),
      perp = new V3();
    for (const pl of placements) {
      sampleSpine(pts, pl.t, P0, Tg);
      const prad = sampleRad(rads, pl.t);
      perpBasis(Tg, N, B);
      perp
        .copy(N)
        .multiplyScalar(Math.cos(pl.az))
        .addScaledVector(B, Math.sin(pl.az));
      if (C.upBias) perp.y = lerp(perp.y, Math.abs(perp.y), C.upBias);
      if (C.flat) perp.y *= 1 - C.flat;
      if (perp.lengthSq() < 1e-4) perp.copy(N);
      perp.normalize();
      const ang = r.rr(C.angle) * DEG;
      const dirc = Tg.clone()
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(perp, Math.sin(ang));
      if (C.flat) dirc.y *= 1 - C.flat * 0.7;
      dirc.normalize();
      const u = clamp((pl.t - C.start) / Math.max(0.01, end - C.start), 0, 1);
      let k;
      if (L === 0)
        k =
          b.forkDepth === 1
            ? SHAPES.vase(u)
            : (SHAPES[C.shape || "round"] || SHAPES.round)(u);
      else k = 1 - 0.45 * pl.t;
      let clen =
        (L === 0 ? T.trunkLen : b.length) * C.len * k * r.range(0.82, 1.16);
      if (L === 0 && T.opts.spreadScale) clen *= T.opts.spreadScale;
      if (C.shape === "irregular") clen *= r.range(0.75, 1.2);
      const crad = Math.min(prad * C.radius * r.range(0.9, 1.08), prad * 0.86);
      const cseed = r.seed();
      growBranch(T, {
        level: L + 1,
        origin: P0.clone(),
        dir: dirc,
        length: clen,
        radius: crad,
        parent: br.id,
        attachT: pl.t,
        seed: cseed,
        forkDepth: 0,
        t0: br.t0 + (br.t1 - br.t0) * pl.t + 0.02,
      });
    }
  }
  if (fork && forks) {
    const F = fork,
      k = r.ri(F.count),
      tipP = pts[n].clone();
    const Tg = pts[n]
        .clone()
        .sub(pts[n - 1])
        .normalize(),
      N = new V3(),
      B = new V3();
    perpBasis(Tg, N, B);
    const az0 = r.range(0, TAU);
    for (let i = 0; i < k; i++) {
      const az = az0 + (i * TAU) / k + r.range(-0.3, 0.3);
      const perp = N.clone()
        .multiplyScalar(Math.cos(az))
        .addScaledVector(B, Math.sin(az));
      const ang = r.rr(F.angle) * DEG;
      const dirc = Tg.clone()
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(perp, Math.sin(ang))
        .normalize();
      growBranch(T, {
        level: 0,
        origin: tipP.clone(),
        dir: dirc,
        length: b.length * F.len * r.range(0.85, 1.12),
        radius: rads[n] * F.radius,
        parent: br.id,
        attachT: 1,
        seed: r.seed(),
        forkDepth: 1,
        t0: br.t1,
      });
    }
  }
  // leaves
  if (T.leafy) addLeaves(T, br);
  return br;
}
