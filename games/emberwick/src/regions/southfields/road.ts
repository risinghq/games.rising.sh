// ---- Southfields: the gate over the road and the crossroads --------------------------------------------
import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, gable, pumpkin } from "../../core/geometry/primitives.js";
import { colBox, colCirc } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { MET, WOOD } from "../../props/context.js";
import { wallLantern } from "../../props/lights-plants.js";
import { hayBale } from "../../props/specialty-fixtures.js";
import { signpost } from "../../props/outdoor.js";
import { OUT } from "../../core/geometry/batches.js";
import { SITES, SOUTH_ROAD, polyAt } from "../region-types-paths.js";
import { kfire } from "../../core/kfires.js";
import { wayfirePillar } from "../region-setpieces.js";

// Starts a fresh batch of solid scenery on the outdoor mesh.
export function startSouthfieldsBatch(occludes: 0 | 1) {
  B.reset();
  B.to(OUT);
  B.occ = occludes;
}

const ROAD_GATE_Z = 158;
const ROAD_GATE_POST_X = 2.5;
const ROAD_GATE_LETTER_COUNT = 9;
const ROAD_GATE_LETTER_SPACING = 0.26;
const GILDED_LETTER = 0xe8c27a;

// The gate over the road where the valley begins: two posts, a beam and a carved sign.
export function buildRoadGate() {
  const z = ROAD_GATE_Z;
  const x = polyAt(SOUTH_ROAD, z);
  const y = terrainH(x, z);
  SITES.gate = { x, z };
  B.push(x, y, z, 0.08);
  for (const side of [-1, 1]) {
    const postX = side * ROAD_GATE_POST_X;
    cyl(postX, -0.3, 0, 0.16, 0.2, 4.3, 7, WOOD.dark, PAT.BARK);
    colCirc(postX, 0, 0.22, -0.5, 4);
    wallLantern(postX, 2.4, 0.14, 0, { int: 4, range: 7 });
  }
  box(0, 3.75, 0, 5.6, 0.22, 0.24, WOOD.dark, PAT.BARK);
  box(0, 3.05, 0.1, 3.1, 0.62, 0.08, WOOD.mid, PAT.PLANK);
  for (const side of [-1, 1])
    box(side * 0.9, 3.66, 0.1, 0.04, 0.12, 0.04, MET.iron);
  box(0, 3.12, 0.15, 2.7, 0.44, 0.02, 0x3a2a1a, PAT.NOISE);
  for (let i = 0; i < ROAD_GATE_LETTER_COUNT; i++) {
    const letterX = -1.05 + i * ROAD_GATE_LETTER_SPACING;
    box(letterX, 3.15, 0.17, 0.14, 0.34, 0.01, GILDED_LETTER, 0, { em: -0.8 });
  }
  B.pop();
  pumpkin(x + 3.4, 0, z + 0.8, 0.26);
  pumpkin(x + 3.0, 0, z + 1.4, 0.18);
  hayBale(x - 3.6, z + 0.6, 0.4);
}

const CROSSROADS = { x: 6, z: 136 };
const SHRINE = { x: 12.5, z: 132, turn: -0.3 };
const SHRINE_CANDLE_COUNT = 3;
const SHRINE_CANDLE_SPACING = 0.3;
const CROSSROADS_PILLAR = { x: 9.8, z: 130.6 };

// A stone shrine with three candles; its flame is the travellers' wayfire.
function buildShrine() {
  const groundY = terrainH(SHRINE.x, SHRINE.z);
  B.push(SHRINE.x, groundY, SHRINE.z, SHRINE.turn);
  box(0, 0, 0, 1.9, 0.3, 1.5, 0x8a857c, PAT.STONE);
  box(0, 0.3, -0.35, 1.4, 1.6, 0.5, 0x9a948a, PAT.STONE);
  gable(0, 1.9, -0.25, 0.9, 0.6, 1.5, 0x6a5a4a, PAT.SLATE, { ry: PI / 2 });
  box(0, 0.3, 0.2, 0.5, 0.5, 0.4, 0x7a746c, PAT.STONE);
  for (let i = 0; i < SHRINE_CANDLE_COUNT; i++) {
    const candleX = -SHRINE_CANDLE_SPACING + i * SHRINE_CANDLE_SPACING;
    cyl(candleX, 0.3, 0.45, 0.05, 0.06, 0.02, 8, MET.brass, PAT.METAL);
    cyl(candleX, 0.32, 0.45, 0.025, 0.028, 0.12 + i * 0.05, 6, 0xf1e4c0);
  }
  const flame = B.wp(0, 0.55, 0.45);
  kfire("shrine", "candle", flame.x, flame.y, flame.z, {
    s: 0.45,
    lit: false,
    int: 3,
    range: 6,
    label: "the travellers’ shrine",
  });
  B.pop();
  colBox(SHRINE.x, SHRINE.z, 2, 1.6, groundY - 0.5, groundY + 2.3);
}

// The crossroads: a signpost, the shrine of the travellers' flame and a wayfire pillar.
export function buildCrossroads() {
  signpost(CROSSROADS.x + 3.2, CROSSROADS.z - 3.4, 0.4, [
    0,
    PI / 2,
    PI,
    -PI / 2 + 0.3,
  ]);
  buildShrine();
  SITES.cross = { x: CROSSROADS.x, z: CROSSROADS.z };
  wayfirePillar(
    "wf_cross",
    CROSSROADS_PILLAR.x,
    CROSSROADS_PILLAR.z,
    "Crossroads",
  );
}
