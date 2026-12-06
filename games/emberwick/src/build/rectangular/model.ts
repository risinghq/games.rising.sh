// ---- what the phases of a rectangular building share: its plan, wall sides and style ----
import { PI } from "../../core/shared.js";
import type { GeomVec2 } from "../../props/context.js";
import type {
  Building,
  GeomRectSpec,
  GeomWallSide,
  GeomWallStyle,
} from "../../core/geometry/building-state.js";

export const WALL_SIDES: GeomWallSide[] = ["S", "N", "E", "W"];
export const FOUNDATION_STONE = 0x8b857a;
export const DEFAULT_FOUNDATION_DEPTH = 0.6;

// Everything the phases share about one building.
export interface RectPlan {
  spec: GeomRectSpec;
  building: Building;
  width: number;
  depth: number;
  wallThickness: number;
  levels: number[];
  levelCount: number;
  innerWidth: number;
  innerDepth: number;
  sides: Record<GeomWallSide, RectSide>;
}

// A wall seen from its own origin: where it stands, which way it faces, and how a
// plan x along the building maps to a position along the wall.
interface RectSide {
  pos: GeomVec2;
  ry: number;
  len: number;
  conv: (v: number) => number;
}

export function rectSides(
  width: number,
  depth: number,
  t: number,
): Record<GeomWallSide, RectSide> {
  return {
    S: {
      pos: [0, depth / 2 - t / 2],
      ry: 0,
      len: width,
      conv: (x: number) => x,
    },
    N: {
      pos: [0, -depth / 2 + t / 2],
      ry: PI,
      len: width,
      conv: (x: number) => -x,
    },
    E: {
      pos: [width / 2 - t / 2, 0],
      ry: PI / 2,
      len: depth - 2 * t,
      conv: (z: number) => -z,
    },
    W: {
      pos: [-width / 2 + t / 2, 0],
      ry: -PI / 2,
      len: depth - 2 * t,
      conv: (z: number) => z,
    },
  };
}

export function rectStyle(plan: RectPlan, floor: number): GeomWallStyle {
  const { style, styleUp } = plan.spec;
  return floor > 0 && styleUp ? styleUp : style;
}
