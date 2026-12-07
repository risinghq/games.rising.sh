// ---- Southfields: the Long Field -----------------------------------------------------------------------
// Stubble in rows, stooks, a dry-stone wall, the Kindling bonfire and the last sheaf standing alone.
import { PI, R, TAU, V3, col, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, sph, torus } from "../../core/geometry/primitives.js";
import { addCircW } from "../../core/physics.js";
import { REG } from "../../core/terrain/layout.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { SPARKLES, WOOD } from "../../props/context.js";
import { scarecrow } from "../../props/outdoor.js";
import { NO_GRASS } from "../../registry/scene.js";
import { plant } from "../../vegetation/instancing.js";
import { SITES } from "../region-types-paths.js";
import { kfire } from "../../core/kfires.js";
import { stoneWall, stook } from "../region-setpieces.js";
import { startSouthfieldsBatch } from "./road.js";

const LONG_FIELD_HALF_WIDTH = 15;
const LONG_FIELD_HALF_DEPTH = 12;
const STUBBLE_ROW_SPACING = 1.1;
const STUBBLE_COLUMN_SPACING = 0.95;
const STUBBLE_BARE_RADIUS_SHEAF = 1.8;
const STUBBLE_BARE_RADIUS_BONFIRE = 2.6;
const STOOK_ROW_SPACING = 4.2;
const STOOK_COLUMN_SPACING = 3.8;
const STOOK_BARE_RADIUS_SHEAF = 10.5;
const STOOK_MISSING_CHANCE = 0.18;
const BONFIRE_OFFSET_X = 6.5;
const BONFIRE_LOG_COUNT = 14;
const BONFIRE_KINDLING_COUNT = 10;
const BONFIRE_STONE_COUNT = 12;
const SHEAF_STALK_COUNT = 26;
const SHEAF_EAR_COUNT = 14;
const SHEAF_STONE_COUNT = 9;
const SHEAF_RIBBON_RED = 0xb8282a;

type LongFieldPlan = {
  centre: { x: number; z: number };
  west: number;
  east: number;
  north: number;
  south: number;
  bonfire: { x: number; z: number };
};

function longFieldPlan(): LongFieldPlan {
  const centre = REG.field;
  return {
    centre,
    west: centre.x - LONG_FIELD_HALF_WIDTH,
    east: centre.x + LONG_FIELD_HALF_WIDTH,
    north: centre.z - LONG_FIELD_HALF_DEPTH,
    south: centre.z + LONG_FIELD_HALF_DEPTH,
    bonfire: { x: centre.x + BONFIRE_OFFSET_X, z: centre.z },
  };
}

// The wall closes the field except for a gap on the east side, marked by two gateposts.
function buildFieldWall(field: LongFieldPlan) {
  const { west, east, north, south } = field;
  stoneWall([
    [east, north + 7],
    [east, north],
    [west, north],
    [west, south],
    [east, south],
    [east, north + 11],
  ]);
  startSouthfieldsBatch(0);
  for (const side of [-1, 1]) {
    const x = east + 0.1;
    const z = north + 9 + side * 2;
    box(x, terrainH(x, z) - 0.2, z, 0.3, 1.25, 0.3, 0x8a847a, PAT.STONE);
  }
}

function plantStubble(field: LongFieldPlan) {
  const { centre, west, east, north, south, bonfire } = field;
  for (let z = north + 1.2; z < south - 0.8; z += STUBBLE_ROW_SPACING) {
    for (let x = west + 1.0; x < east - 0.8; x += STUBBLE_COLUMN_SPACING) {
      if (Math.hypot(x - centre.x, z - centre.z) < STUBBLE_BARE_RADIUS_SHEAF)
        continue;
      if (
        Math.hypot(x - bonfire.x, z - bonfire.z) < STUBBLE_BARE_RADIUS_BONFIRE
      )
        continue;
      plant(
        "stubble",
        x + rnd(-0.12, 0.12),
        z + rnd(-0.08, 0.08),
        rnd(0.9, 1.15),
        {
          col: false,
          dy: 0,
        },
      );
    }
  }
}

function standStooks(field: LongFieldPlan) {
  const { centre, west, east, north, south } = field;
  startSouthfieldsBatch(1);
  for (let z = north + 3; z < south - 2; z += STOOK_ROW_SPACING) {
    for (let x = west + 2.5; x < east - 2; x += STOOK_COLUMN_SPACING) {
      if (Math.hypot(x - centre.x, z - centre.z) < STOOK_BARE_RADIUS_SHEAF)
        continue;
      if (R() < STOOK_MISSING_CHANCE) continue;
      stook(x + rnd(-0.6, 0.6), z + rnd(-0.5, 0.5), rnd(0.9, 1.1));
    }
  }
}

// The Kindling bonfire, built and waiting: leaning logs, kindling, a ring of stones.
function buildBonfire(field: LongFieldPlan) {
  const { x, z } = field.bonfire;
  const y = terrainH(x, z);
  B.push(x, y, z, 0.2);
  for (let i = 0; i < BONFIRE_LOG_COUNT; i++) {
    const angle = (i / BONFIRE_LOG_COUNT) * TAU;
    B.push(Math.cos(angle) * 0.9, 0, Math.sin(angle) * 0.9, -angle);
    cyl(0, 0, 0, 0.09, 0.12, 2.7, 6, vary(WOOD.dark, 0.12), PAT.BARK, {
      rz: 0.42,
    });
    B.pop();
  }
  for (let i = 0; i < BONFIRE_KINDLING_COUNT; i++) {
    const angle = rnd(0, TAU);
    box(
      Math.cos(angle) * 0.6,
      0.15,
      Math.sin(angle) * 0.6,
      1.2,
      0.14,
      0.14,
      vary(WOOD.mid, 0.1),
      PAT.BARK,
      {
        ry: rnd(0, 3),
      },
    );
  }
  for (let i = 0; i < BONFIRE_STONE_COUNT; i++) {
    const angle = (i / BONFIRE_STONE_COUNT) * TAU;
    sph(
      Math.cos(angle) * 1.9,
      0.04,
      Math.sin(angle) * 1.9,
      0.22,
      vary(0x8a857c, 0.1),
      PAT.STONE,
      {
        det: 0,
        sy: 0.6,
      },
    );
  }
  B.pop();
  addCircW(x, z, 1.25, y - 0.5, y + 2.4);
  NO_GRASS.push({ x, z, r: 2.4 });
  SITES.bonfire = kfire("bonfire", "hearth", x, y + 0.6, z, {
    s: 2.2,
    lit: false,
    int: 20,
    range: 16,
    label: "the Kindling bonfire",
    locked: "midnight",
  });
}

// The Last Sheaf: tied with red ribbon, never cut, faintly gilded by the low sun.
function buildLastSheaf(field: LongFieldPlan) {
  const { x, z } = field.centre;
  const y = terrainH(x, z);
  SITES.sheaf = { x, z, y };
  B.push(x, y - 0.05, z, 0.3);
  for (let i = 0; i < SHEAF_STALK_COUNT; i++) {
    const angle = rnd(0, TAU);
    const radius = rnd(0, 0.16);
    const lean = {
      x: Math.sin(angle) * radius * 0.5,
      z: -Math.cos(angle) * radius * 0.5,
    };
    cyl(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius,
      0.012,
      0.02,
      rnd(1.15, 1.45),
      4,
      vary(0xe2c060, 0.08),
      0,
      {
        rx: lean.x,
        rz: lean.z,
        em: -0.25,
        sway: 0.25,
        swayH: 1,
      },
    );
  }
  for (let i = 0; i < SHEAF_EAR_COUNT; i++) {
    const angle = rnd(0, TAU);
    cyl(
      Math.cos(angle) * 0.12,
      1.28,
      Math.sin(angle) * 0.12,
      0.03,
      0.03,
      0.22,
      4,
      0xe8c870,
      PAT.STRAW,
      {
        rz: -Math.cos(angle) * 0.5,
        rx: Math.sin(angle) * 0.5,
        em: -0.3,
        sway: 0.4,
      },
    );
  }
  torus(0, 0.72, 0, 0.13, 0.025, 4, 12, SHEAF_RIBBON_RED, 0, { rx: PI / 2 });
  box(0.1, 0.45, 0.12, 0.05, 0.3, 0.01, SHEAF_RIBBON_RED, 0, { rz: 0.2 });
  box(-0.06, 0.45, 0.13, 0.05, 0.28, 0.01, SHEAF_RIBBON_RED, 0, { rz: -0.25 });
  for (let i = 0; i < SHEAF_STONE_COUNT; i++) {
    const angle = (i / SHEAF_STONE_COUNT) * TAU;
    sph(
      Math.cos(angle) * 1.3,
      0.04,
      Math.sin(angle) * 1.3,
      0.16,
      vary(0x9a948a, 0.1),
      PAT.STONE,
      {
        det: 0,
        sy: 0.6,
      },
    );
  }
  B.pop();
  addCircW(x, z, 0.3, y - 0.5, y + 1.5);
  SPARKLES.push({
    p: new V3(x, y + 1.1, z),
    r: 0.5,
    c: col(0xffe08a),
    rate: 1.2,
  });
  NO_GRASS.push({ x, z, r: 1.8 });
}

export function buildLongField() {
  const field = longFieldPlan();
  buildFieldWall(field);
  plantStubble(field);
  standStooks(field);
  buildBonfire(field);
  buildLastSheaf(field);
  scarecrow(field.centre.x - 9, field.centre.z + 6, 0.7);
  scarecrow(field.centre.x + 8, field.centre.z - 7, -0.4);
}
