import type * as THREE from "three";
import type { P3 } from "../../three/view";

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Shortest signed angle from a to b. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** A point handed to the effects (they read it at once): reused. */
const at: P3 = { x: 0, y: 0, h: 0 };

/** A world-space vector as an effects point (x, y ground, h height). */
export function p3(v: THREE.Vector3, out = at): P3 {
  out.x = v.x;
  out.y = v.z;
  out.h = v.y;
  return out;
}
