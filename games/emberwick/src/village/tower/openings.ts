// Windows by octagon wall index, per floor. The ground floor also has the door on wall 0.
import { col } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { cyl, sph, torus } from "../../core/geometry/primitives.js";
import { MET, SPARKLES, light } from "../../props/context.js";
import type {
  Building,
  GeomOpening,
} from "../../core/geometry/building-state.js";
import { dr, wn } from "../state.js";
import {
  TOWER_ROOF_HEIGHT,
  TOWER_TRIM_COLOR,
  TOWER_WALL_TOP,
} from "./dimensions.js";

export function towerOpenings(): Record<number, [number, GeomOpening][]> {
  const window = (o = {}) =>
    wn(0, { w: 0.7, h: 1.4, b: 1.0, frame: TOWER_TRIM_COLOR, ...o });
  const stained = { glass: "stained" };
  return {
    0: [
      [0, dr(0, 1.2, { h: 2.4, color: 0x3a2a4a })],
      [1, window()],
      [2, window(stained)],
    ],
    1: [
      [0, window()],
      [2, window(stained)],
    ],
    2: [[1, window()]],
    3: [
      [0, window()],
      [1, window()],
      [2, window(stained)],
    ],
    4: [
      [0, window()],
      [1, window()],
      [2, window(stained)],
    ],
    5: [
      [1, window()],
      [2, window(stained)],
    ],
    6: [[2, window(stained)]],
    7: [
      [0, window()],
      [1, window()],
      [2, window(stained)],
    ],
  };
}

// A gold spire topped by a glowing orb, ring, sparkles and a purple light.
export function addTowerFinial(_b: Building) {
  const top = TOWER_WALL_TOP + 0.2 + TOWER_ROOF_HEIGHT;
  const orbY = top + 1.05;
  cyl(0, top - 0.4, 0, 0.03, 0.08, 1.4, 6, MET.gold, PAT.METAL);
  sph(0, orbY, 0, 0.26, 0xb69cff, 0, { det: 0, em: 2.2, sy: 1.5 });
  torus(0, orbY, 0, 0.36, 0.025, 4, 16, MET.gold, PAT.METAL);
  SPARKLES.push({ p: B.wp(0, orbY, 0), r: 0.6, c: col(0xc8b0ff), rate: 6 });
  light(0, top + 1.0, 0, {
    color: 0xa080ff,
    int: 6,
    range: 10,
    night: 1,
    glow: 1.6,
  });
}
