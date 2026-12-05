// ---- shadow camera follows the focus, snapped to texels -------------------------------------------
import type * as THREE from "three";
import { UPV, V3 } from "../../core/shared.js";
import { SHADOW_HALF, sun } from "../../world/sky.js";
import { SUNDIR } from "./day_night.js";

const SUN_SHADOW_DISTANCE = 70;

const _sv: THREE.Vector3 = new V3(),
  _sx: THREE.Vector3 = new V3(),
  _sy: THREE.Vector3 = new V3();

export function updateSun(focus: THREE.Vector3): void {
  const d = SUNDIR;
  _sx.crossVectors(d, UPV).normalize();
  _sy.crossVectors(_sx, d).normalize();
  const texel = (SHADOW_HALF * 2) / sun.shadow.mapSize.x;
  const a = Math.round(focus.dot(_sx) / texel) * texel,
    b = Math.round(focus.dot(_sy) / texel) * texel,
    c = focus.dot(d);
  _sv.copy(_sx).multiplyScalar(a).addScaledVector(_sy, b).addScaledVector(d, c);
  sun.target.position.copy(_sv);
  sun.position.copy(_sv).addScaledVector(d, SUN_SHADOW_DISTANCE);
  sun.target.updateMatrixWorld();
}
