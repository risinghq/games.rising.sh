import { TAU, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, lathe, sph } from "../../core/geometry/primitives.js";
import { terrainH } from "../../core/terrain/height_cache.js";
import { MET, WOOD, fire } from "../../props/context.js";
import { rug } from "../../props/interior_fixtures.js";
import { OUT } from "../../core/geometry/batches.js";
import { SITES } from "../../reg_b/region-types-paths.js";
import { FAR_KEEP } from "../../reg_b/southfields/far_placement.js";

const ORRIN_CAMP_X = -99.5;
const ORRIN_CAMP_Z = -49.5;
const CAMP_FIRE_STONE_COUNT = 8;
const CAMP_FIRE_STONE_RADIUS = 0.55;
const CAMP_TRIPOD_LEG_COUNT = 3;

// Orrin's camp, three nights cold.
export function buildOrrinCamp() {
  const x = ORRIN_CAMP_X,
    z = ORRIN_CAMP_Z,
    y = terrainH(x, z);
  SITES.camp = { x, z, y };
  B.reset();
  B.to(OUT);
  B.occ = 0;
  B.ground = 0;
  addColdCampfire(x, y, z);
  rug(x + 1.8, z + 0.6, 0.4, 1.9, 0.8, 0x3a2a5a);
  box(x + 1.1, y + 0.02, z + 0.3, 0.42, 0.14, 0.6, 0xd8ccb0, PAT.NOISE, {
    ry: 0.4,
  });
  addCampBedroll(x - 1.5, y, z + 0.9);
  addCampPot(x + 0.9, y, z - 1.0);
  B.ground = -1;
  FAR_KEEP.push({ x, z, r: 3 });
}

function addColdCampfire(x: number, y: number, z: number) {
  for (let i = 0; i < CAMP_FIRE_STONE_COUNT; i++) {
    const a = (i / CAMP_FIRE_STONE_COUNT) * TAU;
    sph(
      x + Math.cos(a) * CAMP_FIRE_STONE_RADIUS,
      y + 0.05,
      z + Math.sin(a) * CAMP_FIRE_STONE_RADIUS,
      0.15,
      vary(0x7a746a, 0.1),
      PAT.STONE,
      { det: 0, sy: 0.7 },
    );
  }
  B.push(x, y, z, 0);
  const hearth = fire(0, 0.02, 0, 0.8, {
    kf: "camp_orrin",
    lit: false,
    kind: "hearth",
    label: "Orrin's campfire",
  })!;
  B.pop();
  hearth.memory = "camp";
}

function addCampBedroll(x: number, y: number, z: number) {
  B.push(x, y, z, 0.8);
  box(0, 0, 0, 0.5, 0.35, 0.3, 0x5a3a24, PAT.NOISE);
  box(0, 0.35, 0, 0.52, 0.06, 0.32, 0x4a2a1a);
  box(0.4, 0, 0.2, 0.3, 0.06, 0.22, 0x6a2a2a, PAT.NOISE, { ry: 0.5 });
  box(0.45, 0.06, 0.25, 0.28, 0.02, 0.2, 0xefe4c8, 0, { ry: 0.5 });
  B.pop();
}

function addCampPot(x: number, y: number, z: number) {
  B.push(x, y, z, 0);
  for (let i = 0; i < CAMP_TRIPOD_LEG_COUNT; i++) {
    const a = (i / CAMP_TRIPOD_LEG_COUNT) * TAU;
    box(
      Math.cos(a) * 0.3,
      0,
      Math.sin(a) * 0.3,
      0.04,
      1.1,
      0.04,
      WOOD.dark,
      0,
      {
        rz: Math.cos(a) * 0.25,
        rx: -Math.sin(a) * 0.25,
      },
    );
  }
  lathe(
    0,
    0.45,
    0,
    [
      [0.001, 0],
      [0.16, 0.02],
      [0.2, 0.15],
      [0.18, 0.26],
    ],
    9,
    MET.iron,
    PAT.METAL,
  );
  B.pop();
}
