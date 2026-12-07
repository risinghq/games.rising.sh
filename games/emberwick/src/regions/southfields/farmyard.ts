// ---- Southfields: Wil's farmyard, the orchard and the cider shed ---------------------------------------
import { R, pick, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, pumpkin } from "../../core/geometry/primitives.js";
import { addCircW, addColW } from "../../core/physics.js";
import { riverDist } from "../../core/terrain/natural-height.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { WOOD } from "../../props/context.js";
import { barrel } from "../../props/interior-fixtures.js";
import { hayBale } from "../../props/specialty-fixtures.js";
import { cart, fence, scarecrow, well } from "../../props/outdoor.js";
import { NO_GRASS } from "../../registry/scene.js";
import { plant } from "../../vegetation/instancing.js";
import { SITES } from "../region-types-paths.js";
import { startSouthfieldsBatch } from "./road.js";

const PUMPKIN_PATCH = {
  x: 23,
  z: 108,
  columns: 7,
  count: 34,
  spacing: 1.7,
  gapChance: 0.2,
};
const PUMPKIN_COLOURS = [0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a];
const PUMPKIN_LEAF_COUNT = 24;
const PUMPKIN_LEAF_AREA = { width: 11, depth: 7.5 };

// Wil's farmyard: a pumpkin patch, haystacks, a well and a cart.
export function buildFarmyard() {
  startSouthfieldsBatch(1);
  for (let i = 0; i < PUMPKIN_PATCH.count; i++) {
    const column = i % PUMPKIN_PATCH.columns;
    const row = Math.floor(i / PUMPKIN_PATCH.columns);
    const x = PUMPKIN_PATCH.x + column * PUMPKIN_PATCH.spacing + rnd(-0.3, 0.3);
    const z = PUMPKIN_PATCH.z + row * PUMPKIN_PATCH.spacing + rnd(-0.3, 0.3);
    if (R() < PUMPKIN_PATCH.gapChance) continue;
    pumpkin(x, 0, z, rnd(0.18, 0.36), pick(PUMPKIN_COLOURS));
  }
  for (let i = 0; i < PUMPKIN_LEAF_COUNT; i++) {
    const x = PUMPKIN_PATCH.x + rnd(0, PUMPKIN_LEAF_AREA.width);
    const z = PUMPKIN_PATCH.z + rnd(0, PUMPKIN_LEAF_AREA.depth);
    box(x, terrainH(x, z), z, rnd(0.5, 1.0), 0.04, 0.1, 0x4a6a2a, PAT.LEAF, {
      ry: rnd(0, 3),
      occ: 0,
    });
  }
  fence(
    [
      [21.5, 106.5],
      [21.5, 117],
      [35.5, 117],
      [35.5, 106.5],
      [29, 106.5],
    ],
    { ground: true },
  );
  NO_GRASS.push({ x: 28.5, z: 111.5, r: 6.5 });
  scarecrow(33.5, 115.5, 2.4);
  hayBale(37.5, 95.5, 0.3);
  hayBale(38.4, 95.0, 1.4);
  hayBale(37.9, 95.3, 0.8, 0.5);
  well(23.5, 101.5);
  cart(48.5, 95.0, 2.6);
  fence(
    [
      [39, 92],
      [50, 92],
      [50, 109],
      [39, 109],
    ],
    { ground: true, c: 0x7a5a3a },
  );
}

const ORCHARD = {
  x: 58,
  z: 50,
  rows: 5,
  columns: 6,
  columnSpacing: 5.2,
  rowSpacing: 5.6,
  rowStagger: 2.4,
};
const ORCHARD_RIVER_CLEARANCE = 9;
const BEEHIVE_ROW = { x: 84, z: 56, count: 5, spacing: 1.6, zigzag: 1.2 };
const CIDER_SHED = { x: 80, z: 46, turn: 0.6 };

// Apple trees in staggered rows, kept back from the river.
function plantOrchard() {
  for (let row = 0; row < ORCHARD.rows; row++) {
    for (let column = 0; column < ORCHARD.columns; column++) {
      const x =
        ORCHARD.x +
        column * ORCHARD.columnSpacing +
        (row % 2) * ORCHARD.rowStagger;
      const z = ORCHARD.z + row * ORCHARD.rowSpacing;
      if (riverDist(x, z) < ORCHARD_RIVER_CLEARANCE) continue;
      plant("apple", x + rnd(-0.4, 0.4), z + rnd(-0.4, 0.4), rnd(0.9, 1.15));
    }
  }
}

function buildBeehives() {
  for (let i = 0; i < BEEHIVE_ROW.count; i++) {
    const x = BEEHIVE_ROW.x + i * BEEHIVE_ROW.spacing;
    const z = BEEHIVE_ROW.z + (i % 2) * BEEHIVE_ROW.zigzag;
    const y = terrainH(x, z);
    B.push(x, y, z, rnd(-0.2, 0.2));
    box(0, 0, 0, 0.5, 0.25, 0.5, WOOD.dark);
    box(0, 0.25, 0, 0.56, 0.62, 0.56, 0xe8d8b8, PAT.STRAW);
    box(0, 0.87, 0, 0.66, 0.08, 0.66, 0x7a5a3a, PAT.PLANK);
    B.pop();
    addCircW(x, z, 0.35, y - 0.3, y + 1);
  }
}

function buildCiderShed() {
  const { x, z } = CIDER_SHED;
  const y = terrainH(x, z);
  B.push(x, y, z, CIDER_SHED.turn);
  for (const [postX, postZ] of [
    [-1.5, -1],
    [1.5, -1],
    [-1.5, 1],
    [1.5, 1],
  ] as const) {
    box(postX, 0, postZ, 0.18, 2.4, 0.18, WOOD.dark, PAT.BARK);
  }
  box(0, 2.3, 0, 3.6, 0.1, 2.6, 0x6a5a3a, PAT.PLANK, { rx: 0.12 });
  box(0, 0, -1.2, 3.2, 1.2, 0.08, WOOD.mid, PAT.PLANK);
  barrel(-0.9, -0.4);
  barrel(0.0, -0.5, { h: 0.7, r: 0.26 });
  barrel(1.0, 0.4, { lying: true });
  B.push(0.6, 0, -0.4, 0);
  cyl(0, 0, 0, 0.5, 0.55, 0.8, 10, WOOD.mid, PAT.BARK);
  box(0, 0.8, 0, 0.12, 0.9, 0.12, WOOD.dark);
  box(0, 1.6, 0, 1.0, 0.1, 0.1, WOOD.dark);
  B.pop();
  B.pop();
  addColW(
    x,
    z,
    1.8,
    1.3,
    Math.cos(-CIDER_SHED.turn),
    Math.sin(-CIDER_SHED.turn),
    y - 0.5,
    y + 2.4,
  );
  SITES.ciderShed = { x, z };
}

// The orchard of the east bank, beehives in the long grass, and the cider shed.
export function buildEastBank() {
  startSouthfieldsBatch(1);
  plantOrchard();
  buildBeehives();
  buildCiderShed();
}
