import type * as THREE from "three";
import { UP, V3, clamp, lerp } from "../util.js";

const _t3 = new V3();

export function sampleSpine(
  pts: readonly THREE.Vector3[],
  t: number,
  outP: THREE.Vector3,
  outT?: THREE.Vector3,
): THREE.Vector3 {
  const n = pts.length - 1,
    f = clamp(t, 0, 1) * n,
    i = Math.min(n - 1, Math.floor(f)),
    u = f - i;
  outP.copy(pts[i]).lerp(pts[i + 1], u);
  if (outT)
    outT
      .copy(pts[i + 1])
      .sub(pts[i])
      .normalize();
  return outP;
}
export function sampleRad(rads: readonly number[], t: number): number {
  const n = rads.length - 1,
    f = clamp(t, 0, 1) * n,
    i = Math.min(n - 1, Math.floor(f)),
    u = f - i;
  return lerp(rads[i], rads[i + 1], u);
}

export function perpBasis(
  tang: THREE.Vector3,
  outN: THREE.Vector3,
  outB: THREE.Vector3,
): void {
  const ref = Math.abs(tang.y) < 0.92 ? UP : _t3.set(1, 0, 0);
  outN.crossVectors(tang, ref).normalize();
  outB.crossVectors(tang, outN).normalize();
}
