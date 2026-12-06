import type * as THREE from "three";
import { SHAPES } from "../data/index.js";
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

type Spec = Tree["spec"];
type Part = Spec["trunk"] | Spec["levels"][number];
type Level = Spec["levels"][number];
type Fork = NonNullable<Spec["fork"]>;

/** A child's spot along its parent (0–1) and the angle round the parent's axis. */
interface Placement {
  t: number;
  az: number;
}

/** One branch's centre line and the radius at each point. */
interface Spine {
  pts: THREE.Vector3[];
  rads: number[];
}

/** The golden angle: successive children spiral round the parent without lining up. */
const GOLDEN = 2.39996;
/** Growth speed in world units per second; a branch is drawn from t0 to t1. */
const GROW_SPEED = 6.5;

/** The radius at `t` along a branch: tapered toward the tip, flared or bottled at the foot of a main trunk. */
function radiusAt(
  P: Part,
  b: BranchPlan,
  tip: number,
  t: number,
  mainTrunk: boolean,
): number {
  let rr = b.radius * (1 - (1 - tip) * Math.pow(t, P.taperExp || 1));
  if (mainTrunk) {
    if (P.flare) rr *= 1 + P.flare * Math.exp(-t * 13);
    if (P.bottle)
      rr *=
        1 +
        P.bottle * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) -
        P.bottle * 0.6 * smooth(0.55, 1, t);
  }
  return Math.max(rr, 0.012);
}

/** Walk the branch's line section by section: gnarl wobbles it, tropism, seeking light, flatness and wind bend it. */
function growSpine(
  T: Tree,
  b: BranchPlan,
  P: Part,
  r: RNG,
  tip: number,
): Spine {
  const n = P.sections || 6;
  const seg = b.length / n;
  const mainTrunk = b.level === 0 && b.forkDepth === 0;
  const pts: THREE.Vector3[] = [];
  const rads: number[] = [];
  const p = b.origin.clone();
  const d = b.dir.clone().normalize();
  const w = new V3();
  const g = P.gnarl || 0;
  for (let i = 0; i <= n; i++) {
    pts.push(p.clone());
    rads.push(radiusAt(P, b, tip, i / n, mainTrunk));
    if (i === n) break;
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
  return { pts, rads };
}

/** Children in rings round the parent. */
function whorlPlacements(
  C: Level,
  whorl: NonNullable<Level["whorl"]>,
  end: number,
  r: RNG,
): Placement[] {
  const placements: Placement[] = [];
  const nW = r.ri(whorl.n);
  for (let wI = 0; wI < nW; wI++) {
    const t = clamp(
      lerp(C.start, end, (wI + r.range(-0.18, 0.18)) / Math.max(1, nW - 1)),
      C.start,
      end,
    );
    const m = r.ri(whorl.per);
    const az0 = r.range(0, TAU);
    for (let j = 0; j < m; j++)
      placements.push({ t, az: az0 + (j * TAU) / m + r.range(-0.22, 0.22) });
  }
  return placements;
}

/** How many children: scaled down on a short branch, set by the options on a main trunk. */
function childCount(T: Tree, b: BranchPlan, C: Level, r: RNG): number {
  let count = r.ri(C.count ?? 0);
  if (b.level === 0 && b.forkDepth === 1)
    count = Math.max(
      2,
      Math.round(count * clamp(b.length / T.trunkLen, 0.35, 1)),
    );
  else if (b.level > 0)
    count = Math.max(
      1,
      Math.round(count * clamp(b.length / T.expLen[b.level], 0.35, 1.25)),
    );
  if (b.level === 0 && b.forkDepth === 0 && T.opts.boughCount)
    count = T.opts.boughCount;
  return count;
}

/** Children spiralling up the parent. */
function spiralPlacements(
  T: Tree,
  b: BranchPlan,
  C: Level,
  end: number,
  r: RNG,
): Placement[] {
  const count = childCount(T, b, C, r);
  const placements: Placement[] = [];
  let az = r.range(0, TAU);
  for (let k = 0; k < count; k++) {
    az += GOLDEN + r.range(-0.4, 0.4);
    placements.push({
      t: lerp(C.start, end, (k + r.range(0.2, 0.8)) / count),
      az,
    });
  }
  return placements;
}

/** The direction a child leaves its parent: out at `az` round the axis, tilted by the level's angle. */
function childDirection(
  C: Level,
  spine: Spine,
  pl: Placement,
  r: RNG,
): { from: THREE.Vector3; dir: THREE.Vector3 } {
  const from = new V3();
  const Tg = new V3();
  const N = new V3();
  const B = new V3();
  sampleSpine(spine.pts, pl.t, from, Tg);
  perpBasis(Tg, N, B);
  const perp = N.clone()
    .multiplyScalar(Math.cos(pl.az))
    .addScaledVector(B, Math.sin(pl.az));
  if (C.upBias) perp.y = lerp(perp.y, Math.abs(perp.y), C.upBias);
  if (C.flat) perp.y *= 1 - C.flat;
  if (perp.lengthSq() < 1e-4) perp.copy(N);
  perp.normalize();
  const ang = r.rr(C.angle) * DEG;
  const dir = Tg.clone()
    .multiplyScalar(Math.cos(ang))
    .addScaledVector(perp, Math.sin(ang));
  if (C.flat) dir.y *= 1 - C.flat * 0.7;
  return { from, dir: dir.normalize() };
}

/** How long a child grows: shaped by where it sits (the crown's outline on the trunk, shorter toward the tip above). */
function childLength(
  T: Tree,
  b: BranchPlan,
  C: Level,
  end: number,
  pl: Placement,
  r: RNG,
): number {
  const u = clamp((pl.t - C.start) / Math.max(0.01, end - C.start), 0, 1);
  let k: number;
  if (b.level !== 0) k = 1 - 0.45 * pl.t;
  else if (b.forkDepth === 1) k = SHAPES.vase(u);
  else k = (SHAPES[C.shape || "round"] || SHAPES.round)(u);
  let len =
    (b.level === 0 ? T.trunkLen : b.length) * C.len * k * r.range(0.82, 1.16);
  if (b.level === 0 && T.opts.spreadScale) len *= T.opts.spreadScale;
  if (C.shape === "irregular") len *= r.range(0.75, 1.2);
  return len;
}

/** Grow the next level out of `br`: whorls or a spiral of children along its line. */
function growChildren(
  T: Tree,
  b: BranchPlan,
  br: Branch,
  spine: Spine,
  r: RNG,
): void {
  const C = T.spec.levels[b.level]!;
  const end = C.end != null ? C.end : 1;
  const placements = C.whorl
    ? whorlPlacements(C, C.whorl, end, r)
    : spiralPlacements(T, b, C, end, r);
  for (const pl of placements) {
    const prad = sampleRad(spine.rads, pl.t);
    const { from, dir } = childDirection(C, spine, pl, r);
    const length = childLength(T, b, C, end, pl, r);
    const radius = Math.min(prad * C.radius * r.range(0.9, 1.08), prad * 0.86);
    growBranch(T, {
      level: b.level + 1,
      origin: from,
      dir,
      length,
      radius,
      parent: br.id,
      attachT: pl.t,
      seed: r.seed(),
      forkDepth: 0,
      t0: br.t0 + (br.t1 - br.t0) * pl.t + 0.02,
    });
  }
}

/** Split the trunk's tip into a fan of new trunks. */
function growForks(
  T: Tree,
  b: BranchPlan,
  br: Branch,
  spine: Spine,
  F: Fork,
  r: RNG,
): void {
  const { pts, rads } = spine;
  const n = pts.length - 1;
  const k = r.ri(F.count);
  const tipP = pts[n].clone();
  const Tg = pts[n]
    .clone()
    .sub(pts[n - 1])
    .normalize();
  const N = new V3();
  const B = new V3();
  perpBasis(Tg, N, B);
  const az0 = r.range(0, TAU);
  for (let i = 0; i < k; i++) {
    const az = az0 + (i * TAU) / k + r.range(-0.3, 0.3);
    const perp = N.clone()
      .multiplyScalar(Math.cos(az))
      .addScaledVector(B, Math.sin(az));
    const ang = r.rr(F.angle) * DEG;
    const dir = Tg.clone()
      .multiplyScalar(Math.cos(ang))
      .addScaledVector(perp, Math.sin(ang))
      .normalize();
    growBranch(T, {
      level: 0,
      origin: tipP.clone(),
      dir,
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

/** Where a branch's tip radius ends, as a share of its base. */
function tipShare(P: Part, b: BranchPlan, forks: boolean): number {
  if (b.level !== 0) return P.tip ?? 0.3;
  if (forks) return P.forkTip ?? 0.3;
  return (b.forkDepth ? 0.12 : P.tip) ?? 0.3;
}

/** Grow one branch, then its children, its fork if it splits, and its leaves. */
export function growBranch(T: Tree, b: BranchPlan): Branch {
  const spec = T.spec;
  const L = b.level;
  const P = L === 0 ? spec.trunk : spec.levels[L - 1];
  const r = new RNG(b.seed);
  const fork = L === 0 && b.forkDepth === 0 ? spec.fork : null;
  const forks =
    !!fork && (T.opts.forceFork || (!T.opts.noFork && r.chance(fork.chance)));
  const spine = growSpine(T, b, P, r, tipShare(P, b, forks));
  const br: Branch = {
    id: T.branches.length,
    level: L,
    parent: b.parent,
    attachT: b.attachT,
    pts: spine.pts,
    rads: spine.rads,
    length: b.length,
    children: [],
    seed: b.seed,
    forkDepth: b.forkDepth,
    t0: b.t0,
    t1: b.t0 + (b.length / GROW_SPEED) * (L === 0 ? 1.15 : 1),
    leafy: false,
  };
  T.branches.push(br);
  if (b.parent >= 0) T.branches[b.parent].children.push(br.id);
  if (L < spec.levels.length) growChildren(T, b, br, spine, r);
  if (fork && forks) growForks(T, b, br, spine, fork, r);
  if (T.leafy) addLeaves(T, br);
  return br;
}
