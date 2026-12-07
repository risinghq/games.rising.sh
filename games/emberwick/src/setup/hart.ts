import * as THREE from "three";
import { PI, R, clamp, lerp, rnd } from "../core/shared.js";
import { scene } from "../registry/scene.js";
import { PS, _pc } from "../systems/particles.js";
import { gloamMaterial } from "../combat/enemy-core/gloam-material.js";
import { BOSS_EYE_MAT, GL_GEO } from "../combat/enemy-core/gloam-mesh.js";
import { STORY } from "../world/shared-types-helpers.js";

// ---- the Wood: what the gloam become when they all come home at once -------------------------------------------------
export function buildHart(): void {
  const g = new THREE.Group(),
    mat = gloamMaterial(0x05030a, 0x6a4ac8);
  const part = (
    geo: THREE.BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const S = new THREE.IcosahedronGeometry(1, 3),
    C = new THREE.ConeGeometry(1, 1, 8),
    Cy = new THREE.CylinderGeometry(1, 1, 1, 7);
  part(S, 0, 4.2, 0, 1.5, 1.35, 2.6); // body
  part(S, 0, 4.6, 2.2, 1.1, 1.35, 1.0, -0.3); // chest
  part(Cy, 0, 5.9, 2.9, 0.45, 2.2, 0.5, 0.55); // neck
  const head = part(S, 0, 7.2, 3.9, 0.55, 0.6, 1.05, 0.25);
  for (const [x, z] of [
    [-0.8, 1.9],
    [0.8, 1.9],
    [-0.8, -1.9],
    [0.8, -1.9],
  ])
    part(C, x, 1.6, z, 0.38, 3.6, 0.38, PI); // legs, tapering to points
  for (const s of [-1, 1]) {
    // antlers like dead branches
    const base: [number, number, number] = [s * 0.35, 7.7, 3.7];
    part(
      Cy,
      base[0] + s * 0.4,
      base[1] + 1.0,
      base[2] - 0.2,
      0.09,
      2.2,
      0.09,
      -0.3,
      0,
      -s * 0.5,
    );
    part(
      Cy,
      base[0] + s * 1.1,
      base[1] + 2.1,
      base[2] - 0.5,
      0.07,
      1.6,
      0.07,
      -0.2,
      0,
      -s * 1.0,
    );
    part(
      Cy,
      base[0] + s * 0.7,
      base[1] + 2.5,
      base[2] + 0.1,
      0.06,
      1.4,
      0.06,
      0.5,
      0,
      -s * 0.2,
    );
    part(
      Cy,
      base[0] + s * 1.7,
      base[1] + 2.9,
      base[2] - 0.8,
      0.05,
      1.2,
      0.05,
      -0.4,
      0,
      -s * 0.7,
    );
    part(
      Cy,
      base[0] + s * 0.5,
      base[1] + 3.2,
      base[2] - 0.6,
      0.05,
      1.1,
      0.05,
      -0.6,
      0,
      s * 0.3,
    );
    const eye = new THREE.Mesh(GL_GEO.eye, BOSS_EYE_MAT);
    eye.scale.setScalar(0.11);
    eye.position.set(s * 0.32, 7.35, 4.5);
    g.add(eye);
  }
  g.visible = false;
  scene.add(g);
  STORY.hart = { g, mat, head, t: 0, heal: 0, y: 0 };
}
export function updateHart(dt: number, t: number): void {
  const H = STORY.hart;
  if (!H || !H.g.visible) return;
  H.t += dt;
  H.mat.uniforms.uT.value = t;
  H.g.position.y = H.y + Math.sin(H.t * 0.9) * 0.15;
  H.head.rotation.x = 0.25 + (H.bow || 0) * 0.65 + Math.sin(H.t * 0.5) * 0.06;
  if (H.heal > 0) {
    const k = clamp(H.heal, 0, 1);
    H.mat.uniforms.uCore.value.setRGB(
      lerp(0.02, 0.08, k),
      lerp(0.012, 0.22, k),
      lerp(0.04, 0.06, k),
    );
    H.mat.uniforms.uRim.value.setRGB(
      lerp(0.42, 0.75, k),
      lerp(0.29, 1.0, k),
      lerp(0.78, 0.45, k),
    );
    H.mat.uniforms.uFade.value = H.fade ?? 1;
  }
  if (R() < dt * 25)
    PS.n.spawn(
      H.g.position.x + rnd(-2, 2),
      H.g.position.y + rnd(1, 6),
      H.g.position.z + rnd(-2.5, 2.5),
      rnd(-0.3, 0.3),
      rnd(0.2, 0.6),
      rnd(-0.3, 0.3),
      rnd(1, 2),
      0.3,
      0.9,
      _pc.set(H.heal > 0.5 ? 0x4a8a3a : 0x140c1c),
      0.5,
      0,
      { drag: 0.8 },
    );
}
