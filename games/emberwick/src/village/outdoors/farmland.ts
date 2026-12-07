// Pumpkin patch and scarecrow west of the weaver.
import { pick, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, pumpkin } from "../../core/geometry/primitives.js";
import { colBox } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { WOOD, gy } from "../../props/context.js";
import { hayBale } from "../../props/specialty-fixtures.js";
import { fence, scarecrow } from "../../props/outdoor.js";
import { NO_GRASS } from "../../registry/scene.js";
import { OUT } from "../../core/geometry/batches.js";
import { buildWheat } from "../../world/crops.js";
import { buildWindmill } from "../windmill.js";

const PATCH_ORIGIN = { x: -34, z: 24 };
const PATCH_PUMPKIN_COUNT = 26;
const PATCH_COLUMNS = 6;
const PATCH_COLUMN_SPACING = 1.5;
const PATCH_ROW_SPACING = 1.6;
const PATCH_JITTER = 0.3;
const PATCH_PUMPKIN_COLORS = [0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a];
const PATCH_LEAF_COUNT = 18;
const PATCH_LEAF_SPREAD = { x: 8, z: 6.4 };
const PATCH_LEAF_COLOR = 0x4a6a2a;
const PATCH_NO_GRASS = { x: -30, z: 27, r: 5.5 };
const PATCH_FENCE: [number, number][] = [
  [-35.2, 22.8],
  [-35.2, 31.4],
  [-25.0, 31.4],
  [-25.0, 22.8],
  [-28.5, 22.8],
];

const CHICKEN_PEN_FENCE: [number, number][] = [
  [-14.5, 24.5],
  [-14.5, 30.5],
  [-7.5, 30.5],
  [-7.5, 24.5],
  [-10.0, 24.5],
];
const COOP_SPOT = { x: -12.8, z: 29.2 };
const COOP_ROOF_COLOR = 0xa2462f;

const WHEAT_FIELD = {
  x: 61,
  z: 27,
  width: 14,
  depth: 9,
  density: 0.15,
  noGrassRadius: 8.5,
};
const WHEAT_FENCE: [number, number][] = [
  [53.5, 21.5],
  [53.5, 32.5],
  [68.5, 32.5],
  [68.5, 21.5],
  [58, 21.5],
];
const WINDMILL_SPOT = { x: 68, z: 13.5 };
const WINDMILL_PADDOCK_FENCE: [number, number][] = [
  [70, -6],
  [70, 6],
  [84, 6],
  [84, -6],
  [74, -6],
];
const FIELD_FENCE_COLOR = 0x8a6a48;

export function buildPumpkinPatch() {
  B.reset();
  B.to(OUT);
  for (let i = 0; i < PATCH_PUMPKIN_COUNT; i++) {
    const x =
      PATCH_ORIGIN.x +
      (i % PATCH_COLUMNS) * PATCH_COLUMN_SPACING +
      rnd(-PATCH_JITTER, PATCH_JITTER);
    const z =
      PATCH_ORIGIN.z +
      Math.floor(i / PATCH_COLUMNS) * PATCH_ROW_SPACING +
      rnd(-PATCH_JITTER, PATCH_JITTER);
    pumpkin(x, 0, z, rnd(0.18, 0.34), pick(PATCH_PUMPKIN_COLORS));
  }
  for (let i = 0; i < PATCH_LEAF_COUNT; i++) {
    const x = PATCH_ORIGIN.x + rnd(0, PATCH_LEAF_SPREAD.x),
      z = PATCH_ORIGIN.z + rnd(0, PATCH_LEAF_SPREAD.z);
    box(
      x,
      terrainH(x, z),
      z,
      rnd(0.5, 1.0),
      0.04,
      0.1,
      PATCH_LEAF_COLOR,
      PAT.LEAF,
      {
        ry: rnd(0, 3),
        occ: 0,
      },
    );
  }
  scarecrow(-30.5, 27.0, 0.6);
  fence(PATCH_FENCE, { ground: true });
  NO_GRASS.push({ ...PATCH_NO_GRASS });
}

function buildChickenCoop(x: number, z: number) {
  B.push(x, gy(x, z), z, 0);
  box(0, 0.3, 0, 1.8, 1.0, 1.2, WOOD.mid, PAT.PLANK);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(sx * 0.8, 0, sz * 0.5, 0.08, 0.3, 0.08, WOOD.dark);
  B.push(0, 1.3, 0, 0);
  box(0, 0, -0.35, 2.0, 0.06, 0.8, COOP_ROOF_COLOR, PAT.TILE, {
    rx: -0.45,
    uv: 3,
  });
  box(0, 0, 0.35, 2.0, 0.06, 0.8, COOP_ROOF_COLOR, PAT.TILE, {
    rx: 0.45,
    uv: 3,
  });
  B.pop();
  box(0, 0.3, 0.62, 0.35, 0.4, 0.04, 0x2a1e16);
  colBox(0, 0, 1.9, 1.3, 0, 1.6);
  B.pop();
}

export function buildChickenPen() {
  fence(CHICKEN_PEN_FENCE, { h: 0.8 });
  buildChickenCoop(COOP_SPOT.x, COOP_SPOT.z);
  hayBale(-9.0, 29.4, 0.2);
}

export function buildWheatField() {
  const { x, z, width, depth, density, noGrassRadius } = WHEAT_FIELD;
  buildWheat(x, z, width, depth, density);
  NO_GRASS.push({ x, z, r: noGrassRadius });
  fence(WHEAT_FENCE, { ground: true, c: FIELD_FENCE_COLOR });
  buildWindmill(WINDMILL_SPOT.x, WINDMILL_SPOT.z);
  fence(WINDMILL_PADDOCK_FENCE, { ground: true, c: FIELD_FENCE_COLOR });
}
