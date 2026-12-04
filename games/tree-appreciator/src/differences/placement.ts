import type * as THREE from "three";
import {
  clearLeavesAround,
  sampleRad,
  sampleSpine,
  subtreeCentroid,
  subtreeIds,
} from "../skeleton/index.js";
import type { Branch, Tree } from "../types.js";
import { DEG, UP, V3, lerp } from "../util.js";
import type { Decor, DiffCtx, Side } from "./types.js";

/* ============================================================
   Differences: each kind knows where it may appear and how to
   apply itself to one twin. Every placement is checked for a
   clear line of sight from where the player will be looking.
   ============================================================ */
const _P = new V3(),
  _Tg = new V3();

export function sideWord(side: string, layout: string): string {
  const portrait = layout === "portrait";
  return side === "A"
    ? portrait
      ? "top"
      : "left"
    : portrait
      ? "bottom"
      : "right";
}

/* ----- geometry relative to the crown's own axis ----- */
export const relX = (ctx: DiffCtx, p: THREE.Vector3): number => p.x - ctx.cx,
  relZ = (ctx: DiffCtx, p: THREE.Vector3): number => p.z - ctx.cz;
const azOf = (ctx: DiffCtx, p: THREE.Vector3) =>
  Math.atan2(relX(ctx, p), relZ(ctx, p));
export const outOf = (ctx: DiffCtx, p: THREE.Vector3): number =>
  Math.hypot(relX(ctx, p), relZ(ctx, p)) / ctx.crownR;
export function frontOK(ctx: DiffCtx, p: THREE.Vector3): boolean {
  const d = Math.hypot(relX(ctx, p), relZ(ctx, p));
  if (d < 0.35) return ctx.front ? relZ(ctx, p) > -0.05 : true;
  return ctx.front ? Math.abs(azOf(ctx, p)) < 60 * DEG : true;
}
export function freeOK(ctx: DiffCtx, p: THREE.Vector3, r: number): boolean {
  for (const u of ctx.used) {
    if (p.distanceTo(u.p) < (r + u.r) * 1.05 + 0.3) return false;
    // both seen from the same side: keep their circles apart on screen too
    if (
      u.front === ctx.front &&
      Math.hypot(p.x - u.p.x, p.y - u.p.y) < (r + u.r) * 0.92 + 0.15
    )
      return false;
  }
  return true;
}

/* ----- line of sight through the foliage ----- */
function viewDir(ctx: DiffCtx, p: THREE.Vector3): THREE.Vector3 {
  if (ctx.front)
    return new V3(ctx.cx, ctx.H * 0.5 + 2.0, ctx.cz + ctx.H * 2.7)
      .sub(p)
      .normalize();
  const o = new V3(relX(ctx, p), 0, relZ(ctx, p));
  if (o.lengthSq() < 1e-4) o.set(0, 0, -1);
  o.normalize();
  o.y = 0.1;
  return o.normalize();
}
function occluderIdx(
  T: Tree,
  p: THREE.Vector3,
  dir: THREE.Vector3,
  ignore: Set<number> | null,
  k: number,
): number[] {
  const res: number[] = [],
    L = T.leaves;
  for (let i = 0; i < L.length; i++) {
    const l = L[i]!;
    if (l.gone || (ignore && ignore.has(l.branch))) continue;
    const hs = l.s * 0.5;
    const cx = l.p.x + l.up.x * hs - p.x,
      cy = l.p.y + l.up.y * hs - p.y,
      cz = l.p.z + l.up.z * hs - p.z;
    const t = cx * dir.x + cy * dir.y + cz * dir.z;
    if (t < 0.1) continue;
    const d2 = cx * cx + cy * cy + cz * cz - t * t,
      R = l.s * 0.46 * k;
    if (d2 < R * R) res.push(i);
  }
  return res;
}
/* open a narrow window to p in both twins; false when too much is in the way */
export function clearView(
  ctx: DiffCtx,
  p: THREE.Vector3,
  maxClear: number,
  k = 1.25,
): boolean {
  const idx = occluderIdx(ctx.A, p, viewDir(ctx, p), null, k);
  if (idx.length > maxClear) return false;
  for (const i of idx) {
    ctx.A.leaves[i]!.gone = true;
    const twin = ctx.B.leaves[i];
    if (twin) twin.gone = true;
  }
  return true;
}
export function clearAround(ctx: DiffCtx, p: THREE.Vector3, r: number): void {
  clearLeavesAround([ctx.A, ctx.B], p, r);
}
/* share of a subtree's leaves that can be seen from the player's side */
export function visibleShare(ctx: DiffCtx, ids: Set<number>): number {
  const T = ctx.A,
    mine = T.leaves.filter((l) => !l.gone && ids.has(l.branch));
  if (!mine.length) return 1;
  const step = Math.max(1, Math.floor(mine.length / 22));
  let n = 0,
    vis = 0;
  for (let i = 0; i < mine.length; i += step) {
    const l = mine[i]!,
      c = l.p.clone().addScaledVector(l.up, l.s * 0.5);
    n++;
    if (occluderIdx(T, c, viewDir(ctx, c), ids, 0.75).length <= 1) vis++;
  }
  return vis / n;
}

/* ----- spots ----- */
export interface SpotFilter {
  levels: readonly number[];
  tMin: number;
  tMax: number;
  minHoriz?: number;
  minOut?: number;
  maxOut?: number;
  minY?: number;
  maxY?: number;
  minYN?: number;
  maxYN?: number;
  maxR?: number;
}
export interface BranchSpot {
  b: Branch;
  t: number;
  p: THREE.Vector3;
  tg: THREE.Vector3;
  r: number;
  horiz: number;
  out: number;
  yN: number;
}
export interface SubtreeFilter {
  levels: readonly number[];
  minLeaves?: number;
  maxLeaves?: number;
  minLen?: number;
  minYN?: number;
  minOut?: number;
}
export interface SubtreeCand {
  b: Branch;
  ids: Set<number>;
  c: THREE.Vector3;
  nl: number;
}

/** Whether a difference may still touch this branch. */
function untouched(ctx: DiffCtx, b: Branch, levels: readonly number[]) {
  return (
    !b.gone && !b.isRoot && levels.includes(b.level) && !ctx.touched.has(b.id)
  );
}

export function branchSpots(ctx: DiffCtx, o: SpotFilter): BranchSpot[] {
  const out: BranchSpot[] = [];
  for (const b of ctx.A.branches) {
    if (!untouched(ctx, b, o.levels) || b.level === 0) continue;
    for (let k = 0; k < 5; k++) {
      const t = lerp(o.tMin, o.tMax, (k + 0.5) / 5);
      sampleSpine(b.pts, t, _P, _Tg);
      const r = sampleRad(b.rads, t);
      const horiz = 1 - Math.abs(_Tg.y),
        outR = outOf(ctx, _P),
        yN = _P.y / ctx.H;
      if (o.minHoriz != null && horiz < o.minHoriz) continue;
      if (o.minOut != null && outR < o.minOut) continue;
      if (o.maxOut != null && outR > o.maxOut) continue;
      if (o.minY != null && _P.y < o.minY) continue;
      if (o.maxY != null && _P.y > o.maxY) continue;
      if (o.minYN != null && yN < o.minYN) continue;
      if (o.maxYN != null && yN > o.maxYN) continue;
      if (o.maxR != null && r > o.maxR) continue;
      if (!frontOK(ctx, _P)) continue;
      out.push({
        b,
        t,
        p: _P.clone(),
        tg: _Tg.clone(),
        r,
        horiz,
        out: outR,
        yN,
      });
    }
  }
  return ctx.rng.shuffle(out);
}
export function subtreeCands(ctx: DiffCtx, o: SubtreeFilter): SubtreeCand[] {
  const T = ctx.A,
    res: SubtreeCand[] = [];
  for (const b of T.branches) {
    if (!untouched(ctx, b, o.levels)) continue;
    const ids = subtreeIds(T, b.id);
    if ([...ids].some((i) => ctx.touched.has(i))) continue;
    const nl = leafCount(T, ids);
    if (o.minLeaves != null && nl < o.minLeaves) continue;
    if (o.maxLeaves != null && nl > o.maxLeaves) continue;
    if (o.minLen != null && b.length < o.minLen) continue;
    const c = subtreeCentroid(T, ids);
    if (
      c.y / ctx.H < (o.minYN || 0.25) ||
      outOf(ctx, c) < (o.minOut || 0.45) ||
      !frontOK(ctx, c)
    )
      continue;
    res.push({ b, ids, c, nl });
  }
  return ctx.rng.shuffle(res);
}
export interface TrunkSpot {
  /** On the bark, facing out. */
  p: THREE.Vector3;
  /** On the trunk's axis. */
  axis: THREE.Vector3;
  /** Outward normal. */
  n: THREE.Vector3;
  r: number;
  tg: THREE.Vector3;
}
/* point on the main trunk at world height y, facing azimuth az (relative to the crown axis) */
export function trunkSpot(
  ctx: DiffCtx,
  y: number,
  az: number,
): TrunkSpot | null {
  const T = ctx.A,
    chain = [T.branches[0]!];
  const lead = T.branches[0]!.children.map((i) => T.branches[i]!).find(
    (c) => c.level === 0,
  );
  if (lead) chain.push(lead);
  for (const br of chain) {
    for (let i = 0; i < br.pts.length - 1; i++) {
      const a = br.pts[i]!,
        c = br.pts[i + 1]!;
      if ((a.y - y) * (c.y - y) <= 0 && Math.abs(c.y - a.y) > 1e-4) {
        const u = (y - a.y) / (c.y - a.y);
        const p = a.clone().lerp(c, u),
          tg = c.clone().sub(a).normalize(),
          r = lerp(br.rads[i]!, br.rads[i + 1]!, u);
        const n = new V3(Math.sin(az), 0, Math.cos(az));
        n.addScaledVector(tg, -n.dot(tg)).normalize();
        return { p: p.clone().addScaledVector(n, r), axis: p, n, r, tg };
      }
    }
  }
  return null;
}
export function lowestBoughY(ctx: DiffCtx): number {
  let y = 1e9;
  for (const b of ctx.A.branches)
    if (b.level === 1 && !b.isRoot) y = Math.min(y, b.pts[0]!.y);
  return Math.min(y, ctx.A.trunkLen);
}
export function pickAz(ctx: DiffCtx): number {
  return ctx.front
    ? ctx.rng.range(-48, 48) * DEG
    : ctx.rng.range(-180, 180) * DEG;
}
export function leafCount(T: Tree, ids: Set<number>): number {
  let n = 0;
  for (const l of T.leaves) if (ids.has(l.branch) && !l.gone) n++;
  return n;
}
export function touchAround(ctx: DiffCtx, b: Branch): void {
  for (const i of subtreeIds(ctx.A, b.id)) ctx.touched.add(i);
  let p = b.parent;
  while (p >= 0) {
    ctx.touched.add(p);
    p = ctx.A.branches[p]!.parent;
  }
}
export function addDecor(ctx: DiffCtx, side: Side, spec: Decor): void {
  (side === "A" ? ctx.decoA : ctx.decoB).push(spec);
}
export function treeOf(ctx: DiffCtx, side: Side): Tree {
  return side === "A" ? ctx.A : ctx.B;
}
export function outwardOf(ctx: DiffCtx, p: THREE.Vector3): THREE.Vector3 {
  const o = new V3(relX(ctx, p), 0, relZ(ctx, p));
  if (o.lengthSq() < 1e-4) o.set(0, 0, 1);
  return o.normalize();
}
export function faceViewer(
  ctx: DiffCtx,
  o: THREE.Vector3,
  jitter: number,
): THREE.Vector3 {
  const v = o.clone().lerp(new V3(0, 0, 1), ctx.front ? 0.5 : 0.12);
  v.y = 0;
  if (v.lengthSq() < 1e-4) v.set(0, 0, 1);
  v.applyAxisAngle(UP, ctx.rng.range(-jitter, jitter));
  return v.normalize();
}
