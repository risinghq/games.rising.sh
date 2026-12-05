// ---- Ada's tomb, the name plaques and the lights around them ----
import { PI } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../../core/geometry/builder.js";
import { ball, box, cyl } from "../../../core/geometry/primitives.js";
import { colBox } from "../../../core/physics.js";
import { light } from "../../../props/context.js";
import { kfire } from "../../../reg_b/region-types-paths.js";
import { UGP } from "../../state.js";
import { cobweb, rubble } from "../../props/cave.js";
import { STONE_PALE } from "./layout.js";

const PLAQUE_COUNT = 7;
const PLAQUE_ARC_START = PI * 0.62;
const PLAQUE_ARC_SPAN = PI * 0.76;
const PLAQUE_RADIUS = 3.35;
const PLAQUE_HEIGHT = 1.5;

const TOMB_STONE = 0xa09e90;
const TOMB_LID_STONE = 0x8e8c80;
const EFFIGY_STONE = 0xb0ae9e;
const TOMB_LEG_OFFSETS: [number, number][] = [
  [-1.35, -0.7],
  [-1.35, 0.7],
  [1.35, -0.7],
  [1.35, 0.7],
];
const TOMB_CANDLE_WAX = 0xf1e4c0;
const RUBBLE_COLOR = 0x7a786c;

const CANDLE_LIGHT = {
  s: 0.6,
  lit: false,
  ug: true,
  zone: "crypt",
  int: 4,
  range: 8,
  label: "the founders’ candles",
  locked: "slabOpen",
};
const CANDLES_OFFSET_X = 1.62;
const CANDLES_HEIGHT = 0.55;
const TOMB_GLOW_HEIGHT = 2.6;
const TOMB_GLOW = {
  color: 0x8ab0d8,
  int: 1.2,
  range: 7,
  flick: 0.03,
  glow: 0,
  prio: 0,
};
const COBWEB = { x: 7.4, rise: 2.5, z: 1.1, spin: -PI / 4, size: 0.8 };

// The names of the founders, on an arc facing the tomb.
export function hangNamePlaques(c: { x: number; z: number }) {
  for (let k = 0; k < PLAQUE_COUNT; k++) {
    const a = PLAQUE_ARC_START + (k / (PLAQUE_COUNT - 1)) * PLAQUE_ARC_SPAN;
    box(
      c.x + Math.cos(a) * PLAQUE_RADIUS,
      PLAQUE_HEIGHT,
      c.z + Math.sin(a) * PLAQUE_RADIUS,
      0.5,
      0.16,
      0.03,
      0xd8d0b0,
      0,
      { ry: -a + PI / 2, em: -0.8, occ: 0 },
    );
  }
}

// Ada's tomb: a stone chest, her effigy holding a lantern to her breast.
export function buildTomb(c: { x: number; z: number }) {
  box(c.x, 0, c.z, 2.3, 0.85, 1.05, TOMB_STONE, PAT.STONE);
  box(c.x, 0.85, c.z, 2.45, 0.1, 1.15, TOMB_LID_STONE, PAT.STONE);
  box(c.x - 0.1, 0.95, c.z, 1.6, 0.18, 0.5, EFFIGY_STONE, PAT.STONE);
  ball(c.x + 0.85, 1.08, c.z, 0.16, EFFIGY_STONE, PAT.STONE);
  for (const arm of [-1, 1])
    box(
      c.x - 0.6,
      0.98,
      c.z + arm * 0.12,
      0.9,
      0.06,
      0.1,
      EFFIGY_STONE,
      PAT.STONE,
    );
  box(c.x + 0.25, 1.13, c.z, 0.18, 0.2, 0.18, 0xc0b89a, PAT.STONE);
  colBox(c.x, c.z, 2.5, 1.2, -0.2, 1.2);
  for (const [ox, oz] of TOMB_LEG_OFFSETS) {
    cyl(c.x + ox, 0, c.z + oz, 0.07, 0.09, 0.85, 6, STONE_PALE, PAT.STONE);
    cyl(c.x + ox, 0.85, c.z + oz, 0.03, 0.035, 0.18, 6, TOMB_CANDLE_WAX);
  }
  rubble(c.x - 2.6, c.z + 2.4, 6, 0.5, RUBBLE_COLOR);
  rubble(c.x + 1.2, c.z - 2.9, 5, 0.4, RUBBLE_COLOR);
}

export function lightTomb(
  c: { x: number; z: number },
  floorY: number,
  dx: number,
  dz: number,
) {
  const candles = B.wp(c.x - CANDLES_OFFSET_X, floorY + CANDLES_HEIGHT, c.z);
  kfire("ada", "ghost", candles.x, candles.y, candles.z, CANDLE_LIGHT);
  UGP.adaTomb = { x: c.x, z: c.z, y: floorY };
  light(c.x, floorY + TOMB_GLOW_HEIGHT, c.z, TOMB_GLOW);
  cobweb(
    dx - COBWEB.x,
    floorY + COBWEB.rise,
    dz - COBWEB.z,
    COBWEB.spin,
    COBWEB.size,
  );
}
