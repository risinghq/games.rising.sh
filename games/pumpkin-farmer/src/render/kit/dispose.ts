// Freeing GPU memory. Shared unit geometries, shared-flagged geometries and cached materials are left alone.
import * as THREE from "three";
import { VC, VCS } from "./materials.js";
import { UNIT } from "./shapes.js";

export function disposeOwnGeos(root: THREE.Object3D) {
  root.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      !UNIT.has(o.geometry) &&
      !o.geometry.userData.shared
    )
      o.geometry.dispose();
  });
}

// Free GPU memory for a subtree (shared unit geometries and cached materials are left alone).
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (
      !(
        o instanceof THREE.Mesh ||
        o instanceof THREE.Points ||
        o instanceof THREE.Line
      )
    )
      return;
    if (!UNIT.has(o.geometry) && !o.geometry.userData.shared)
      o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.userData.vc || m === VC || m === VCS) continue;
      if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
      m.dispose();
    }
  });
}
