// ---- doors ---------------------------------------------------------------------------------------------------
import * as THREE from "three";
import { dampf } from "../core/shared.js";
import { DOORS } from "../core/geometry/building-state.js";
import { CHARS } from "../chars/models/parts.js";

const _dm = new THREE.Matrix4();
export function updateDoors(dt: number) {
  for (const d of DOORS) {
    let open = false;
    for (const c of CHARS) {
      if (
        Math.abs(c.y - d.y) < 1.5 &&
        (c.x - d.x) ** 2 + (c.z - d.z) ** 2 < 3.2
      ) {
        open = true;
        break;
      }
    }
    d.target = open ? d.open : 0;
    if (Math.abs(d.ang - d.target) > 0.001) {
      d.ang = dampf(d.ang, d.target, open ? 6 : 3, dt);
      d.mesh.matrix.multiplyMatrices(d.base, _dm.makeRotationY(d.ang));
    }
  }
}
