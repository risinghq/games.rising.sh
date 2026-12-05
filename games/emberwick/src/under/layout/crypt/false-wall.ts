import * as THREE from "three";
import { rnd } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { Batch } from "../../../core/geometry/batches.js";
import { B } from "../../../core/geometry/builder.js";
import { box } from "../../../core/geometry/primitives.js";
import { addColW } from "../../../core/physics.js";
import { withLocal } from "../../../build/building_state.js";
import { scene } from "../../../world/scene.js";
import { UGM, UGMAT, UGP } from "../../state.js";

const FAKE_WALL_X = 6.95;
const FAKE_WALL = {
  sink: 0.05,
  thickness: 0.55,
  height: 2.75,
  length: 2.5,
  color: 0x9a988a,
};
const FAKE_WALL_CRACKS = {
  count: 5,
  color: 0x7a786c,
  first: 0.3,
  spacing: 0.5,
  spread: 0.8,
  length: { min: 0.3, max: 0.8 },
};
const FAKE_WALL_MATERIAL_FLAG = 200;
const FAKE_WALL_COLLISION = {
  radius: 0.3,
  halfLength: 1.25,
  bottom: 0.5,
  top: 2.7,
};

// A wall that was never there: built the same as the passage walls, it melts under Reveal.
export function addFalseWall(dx: number, dz: number, floorY: number) {
  const x = dx - FAKE_WALL_X;
  const batch = new Batch(true);
  withLocal(() => {
    B.to(batch);
    B.occ = 0;
    box(
      x,
      floorY - FAKE_WALL.sink,
      dz,
      FAKE_WALL.thickness,
      FAKE_WALL.height,
      FAKE_WALL.length,
      FAKE_WALL.color,
      FAKE_WALL_MATERIAL_FLAG + PAT.STONE,
    );
    for (let i = 0; i < FAKE_WALL_CRACKS.count; i++) {
      const crackZ =
        dz + rnd(-FAKE_WALL_CRACKS.spread, FAKE_WALL_CRACKS.spread);
      const crackLength = rnd(
        FAKE_WALL_CRACKS.length.min,
        FAKE_WALL_CRACKS.length.max,
      );
      box(
        x + 0.29,
        floorY + FAKE_WALL_CRACKS.first + i * FAKE_WALL_CRACKS.spacing,
        crackZ,
        0.02,
        0.06,
        crackLength,
        FAKE_WALL_CRACKS.color,
        FAKE_WALL_MATERIAL_FLAG,
        { occ: 0 },
      );
    }
  });
  const mesh = new THREE.Mesh(batch.toGeometry(), UGMAT!);
  mesh.matrixAutoUpdate = false;
  mesh.userData.ug = "crypt";
  mesh.visible = false;
  scene.add(mesh);
  UGM.push(mesh);
  const c = FAKE_WALL_COLLISION;
  const col = addColW(
    x,
    dz,
    c.radius,
    c.halfLength,
    1,
    0,
    floorY - c.bottom,
    floorY + c.top,
    "ug",
  );
  UGP.cryptWall = { x, z: dz, y: floorY, mesh, col };
}
