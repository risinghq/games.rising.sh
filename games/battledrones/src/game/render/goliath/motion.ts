import type * as THREE from "three";
import type { P3 } from "../../three/view";

/** A point handed to the effects (they read it at once): reused. */
const at: P3 = { x: 0, y: 0, h: 0 };

/** A world-space vector as an effects point (x, y ground, h height). */
export function p3(v: THREE.Vector3, out = at): P3 {
  out.x = v.x;
  out.y = v.z;
  out.h = v.y;
  return out;
}
