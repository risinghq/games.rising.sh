import * as THREE from "three";
import type { Tree } from "../types.js";
import { lerp, V3 } from "../util.js";
import { computeFluff } from "./leaves.js";

/* ---------- cloning & mutation primitives ---------- */
export function cloneTree(T: Tree): Tree {
  const C = Object.assign({}, T);
  C.branches = T.branches.map((b) =>
    Object.assign({}, b, {
      pts: b.pts.map((v) => v.clone()),
      rads: b.rads.slice(),
      children: b.children.slice(),
      ringT: b.ringT ? b.ringT.slice() : undefined,
    }),
  );
  C.leaves = T.leaves.map((l) =>
    Object.assign({}, l, {
      p: l.p.clone(),
      up: l.up.clone(),
      fluff: l.fluff.clone(),
    }),
  );
  C.fruits = T.fruits.map((f) => Object.assign({}, f, { p: f.p.clone() }));
  return C;
}
export function subtreeIds(T: Tree, id: number): Set<number> {
  const out = new Set([id]),
    stack = [id];
  while (stack.length) {
    const b = T.branches[stack.pop()!];
    for (const c of b.children)
      if (!out.has(c)) {
        out.add(c);
        stack.push(c);
      }
  }
  return out;
}
export function subtreeCentroid(
  T: Tree,
  ids: ReadonlySet<number>,
): THREE.Vector3 {
  const c = new V3();
  let n = 0;
  for (const l of T.leaves)
    if (ids.has(l.branch) && !l.gone) {
      c.add(l.p);
      n++;
    }
  if (!n)
    for (const id of ids) {
      const b = T.branches[id];
      for (const p of b.pts) {
        c.add(p);
        n++;
      }
    }
  return n ? c.multiplyScalar(1 / n) : c;
}
export function subtreeExtent(
  T: Tree,
  ids: ReadonlySet<number>,
  center: THREE.Vector3,
): number {
  const d = [];
  for (const l of T.leaves)
    if (ids.has(l.branch) && !l.gone) d.push(l.p.distanceTo(center));
  for (const id of ids) {
    const b = T.branches[id];
    for (const p of b.pts) d.push(p.distanceTo(center));
  }
  d.sort((a, b) => a - b);
  return d.length ? d[Math.floor(d.length * 0.85)] : 0.5;
}
export function removeSubtree(T: Tree, id: number): Set<number> {
  const ids = subtreeIds(T, id);
  for (const i of ids) T.branches[i].gone = true;
  for (const l of T.leaves) if (ids.has(l.branch)) l.gone = true;
  for (const f of T.fruits) if (ids.has(f.branch)) f.gone = true;
  return ids;
}
export function stripLeaves(T: Tree, ids: ReadonlySet<number>): void {
  for (const l of T.leaves) if (ids.has(l.branch)) l.gone = true;
  for (const f of T.fruits) if (ids.has(f.branch)) f.gone = true;
}
export function rotateSubtree(
  T: Tree,
  id: number,
  axis: THREE.Vector3,
  angle: number,
): Set<number> {
  const ids = subtreeIds(T, id),
    pivot = T.branches[id].pts[0].clone();
  const q = new THREE.Quaternion().setFromAxisAngle(
    axis.clone().normalize(),
    angle,
  );
  const rot = (v: THREE.Vector3) => v.sub(pivot).applyQuaternion(q).add(pivot);
  for (const i of ids) for (const p of T.branches[i].pts) rot(p);
  for (const l of T.leaves)
    if (ids.has(l.branch)) {
      rot(l.p);
      l.up.applyQuaternion(q);
      computeFluff(T, l);
    }
  for (const f of T.fruits) if (ids.has(f.branch)) rot(f.p);
  return ids;
}
export function truncateBranch(
  T: Tree,
  id: number,
  frac: number,
): { cut: THREE.Vector3; removed: Set<number> } {
  const b = T.branches[id];
  const n = b.pts.length - 1,
    f = frac * n,
    i = Math.floor(f),
    u = f - i;
  const cut = b.pts[i].clone().lerp(b.pts[Math.min(n, i + 1)], u),
    cr = lerp(b.rads[i], b.rads[Math.min(n, i + 1)], u);
  const removed = new Set<number>();
  for (const c of b.children) {
    const cb = T.branches[c];
    if (cb.attachT > frac - 0.02)
      for (const x of removeSubtree(T, c)) removed.add(x);
  }
  for (const l of T.leaves)
    if (l.branch === id && l.t > frac - 0.03) l.gone = true;
  for (const fr of T.fruits) if (fr.branch === id) fr.gone = true;
  const keep = Math.max(1, i);
  const times = b.pts.map((_, k) => lerp(b.t0, b.t1, k / n));
  b.pts = b.pts.slice(0, keep + 1);
  b.rads = b.rads.slice(0, keep + 1);
  b.ringT = times.slice(0, keep + 1);
  b.pts.push(cut);
  b.rads.push(cr * 0.92);
  b.ringT.push(lerp(b.t0, b.t1, frac));
  b.snapped = true;
  return { cut, removed };
}
export function clearLeavesAround(
  Ts: readonly Tree[],
  center: THREE.Vector3,
  radius: number,
): void {
  for (const T of Ts)
    for (const l of T.leaves)
      if (l.p.distanceTo(center) < radius) l.gone = true;
}
