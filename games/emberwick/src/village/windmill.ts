import * as THREE from "three";
import { PI } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { worldMat } from "../core/materials/world_material.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl } from "../core/geometry/primitives.js";
import { colCirc } from "../core/physics.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { ANIMS, MET, WOOD } from "../props/context.js";
import { withLocal } from "../core/geometry/building_state.js";
import { scene } from "../world/scene.js";
import { OUT } from "../core/geometry/batches.js";

export function buildWindmill(x: number, z: number) {
  const y = terrainH(x, z) - 0.2;
  B.reset();
  B.to(OUT);
  B.push(x, y, z, -PI / 2 + 0.2);
  cyl(0, 0, 0, 2.3, 3.1, 9.5, 8, 0xd8ccb2, PAT.PLASTER, { r0: PI / 8 });
  cyl(0, 0, 0, 3.2, 3.3, 0.6, 8, 0x8b857a, PAT.STONE, { r0: PI / 8 });
  box(0, 0.4, 2.85, 1.1, 2.1, 0.2, WOOD.red, PAT.PLANK);
  for (const [yy, a] of [
    [4.2, 0.6],
    [6.8, -0.8],
    [3.0, 2.4],
  ]) {
    box(
      Math.sin(a) * 2.75,
      yy,
      Math.cos(a) * 2.75,
      0.55,
      0.8,
      0.18,
      0x3a3040,
      0,
      { ry: a },
    );
  }
  cyl(0, 9.4, 0, 0.3, 2.65, 2.8, 10, 0x6b4a33, PAT.SLATE, { uv: 3 });
  cyl(0, 12.0, 0, 0.05, 0.08, 0.8, 5, MET.iron);
  box(0, 9.5, 2.45, 0.5, 0.5, 0.9, 0x5a3a24, PAT.PLANK);
  colCirc(0, 0, 3.1, -2, 12);
  const hubWorld = B.wp(0, 9.75, 3.0);
  const hubDir = B.wdir(0, 0, 1);
  B.pop();
  const sb = new Batch();
  withLocal(() => {
    B.to(sb);
    cyl(0, -0.3, 0, 0.32, 0.32, 0.6, 8, WOOD.dark, PAT.PLANK, { rx: PI / 2 });
    for (let i = 0; i < 4; i++) {
      B.push(0, 0, 0.2, 0, 0, (i * PI) / 2);
      box(0, 0.2, 0, 0.16, 6.3, 0.14, WOOD.mid, PAT.PLANK);
      for (let k = 0; k < 8; k++)
        box(0.55, 1.2 + k * 0.68, 0, 1.2, 0.05, 0.05, WOOD.light);
      box(1.12, 1.2, 0, 0.06, 5.0, 0.06, WOOD.light);
      box(0.6, 1.25, -0.02, 1.0, 4.9, 0.02, 0xe8e0cc, PAT.NOISE, { occ: 1 });
      B.pop();
    }
  });
  const sails = new THREE.Mesh(sb.toGeometry(), worldMat());
  sails.castShadow = true;
  sails.receiveShadow = true;
  sails.position.copy(hubWorld);
  sails.lookAt(hubWorld.clone().add(hubDir));
  scene.add(sails);
  ANIMS.push((dt) => {
    sails.rotateZ(dt * 0.55);
  });
}
