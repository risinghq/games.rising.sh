import * as THREE from "three";
import { TAU, UPV, V3, rnd } from "../core/shared.js";
import { worldMat } from "../core/materials/world-material.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { scene } from "../registry/scene.js";
import { grassGeometry } from "./grass-geometry.js";

export function buildWheat(
  cx: number,
  cz: number,
  w: number,
  d: number,
  ry: number,
) {
  const geo = grassGeometry(1.0, 5, 0x9a7a2a, 0xe8c860);
  const n = Math.floor(w * d * 7);
  const mesh = new THREE.InstancedMesh(geo, worldMat({ rough: 1 }), n);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new V3(),
    p = new V3();
  const cs = Math.cos(ry),
    sn = Math.sin(ry);
  for (let i = 0; i < n; i++) {
    const lx = rnd(-w / 2, w / 2),
      lz = rnd(-d / 2, d / 2);
    const x = cx + lx * cs + lz * sn,
      z = cz - lx * sn + lz * cs;
    p.set(x, terrainH(x, z) - 0.02, z);
    q.setFromAxisAngle(UPV, rnd(0, TAU));
    const k = rnd(0.85, 1.15);
    s.set(k, k * rnd(0.9, 1.2), k);
    m4.compose(p, q, s);
    mesh.setMatrixAt(i, m4);
  }
  mesh.receiveShadow = true;
  scene.add(mesh);
}
