// ---- a rectangular building, built phase by phase: walls, floors, stairs, roof, furniture ----
import { DEG, PI } from '../../core/shared.js';
import { rectPts } from '../../core/physics.js';
import { addPad, padLevel } from '../../core/terrain/pads.js';
import { GeomVec2 } from '../../props/context.js';
import { Building, GeomRectSpec, GeomWallSide, GeomWallStyle } from '../building_state.js';
import { addRectWalls } from './walls.js';
import { addRectDoorSteps, addRectFoundationAndFloor, addRectUpperSlabs } from './floors.js';
import { addRectPartitions, addRectStairs } from './interior.js';
import { addRectFurniture, addRectRoof } from './roof.js';


export const WALL_SIDES: GeomWallSide[] = ["S", "N", "E", "W"];
const DEFAULT_WALL_THICKNESS = 0.3;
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

function rectSides(width: number, depth: number, t: number): Record<GeomWallSide, RectSide> {
  return {
    S: { pos: [0, depth / 2 - t / 2], ry: 0, len: width, conv: (x: number) => x },
    N: { pos: [0, -depth / 2 + t / 2], ry: PI, len: width, conv: (x: number) => -x },
    E: { pos: [width / 2 - t / 2, 0], ry: PI / 2, len: depth - 2 * t, conv: (z: number) => -z },
    W: { pos: [-width / 2 + t / 2, 0], ry: -PI / 2, len: depth - 2 * t, conv: (z: number) => z },
  };
}

export function rectStyle(plan: RectPlan, floor: number): GeomWallStyle {
  const { style, styleUp } = plan.spec;
  return floor > 0 && styleUp ? styleUp : style;
}

// Levels the ground, lays the pad and creates the building with its footprint and zones.
function planRect(spec: GeomRectSpec): RectPlan {
  const width = spec.w;
  const depth = spec.d;
  const wallThickness = spec.t ?? DEFAULT_WALL_THICKNESS;
  const ry = (spec.rot || 0) * DEG;
  if (spec.y === undefined) spec.y = padLevel(spec.x, spec.z, ry, width / 2, depth / 2);
  if (!spec.noPad) {
    addPad({
      x: spec.x,
      z: spec.z,
      ry,
      hx: width / 2,
      hz: depth / 2,
      m: spec.padM ?? 1.6,
      f: spec.padF ?? 5,
      y: spec.y,
    });
  }
  const building = new Building(spec);
  building.footprint = [
    building.local(-width / 2, -depth / 2),
    building.local(width / 2, -depth / 2),
    building.local(width / 2, depth / 2),
    building.local(-width / 2, depth / 2),
  ];
  const innerWidth = width - 2 * wallThickness;
  const innerDepth = depth - 2 * wallThickness;
  const toWorld = (p: GeomVec2) => building.local(p[0], p[1]);
  building.zone = rectPts(0, 0, innerWidth - 0.1, innerDepth - 0.1).map(toWorld);
  building.zoneOut = rectPts(0, 0, innerWidth + 0.25, innerDepth + 0.25).map(toWorld);
  return {
    spec,
    building,
    width,
    depth,
    wallThickness,
    levels: spec.levels,
    levelCount: spec.levels.length,
    innerWidth,
    innerDepth,
    sides: rectSides(width, depth, wallThickness),
  };
}

export function buildRect(spec: GeomRectSpec) {
  const plan = planRect(spec);
  addRectWalls(plan);
  addRectFoundationAndFloor(plan);
  addRectDoorSteps(plan);
  addRectUpperSlabs(plan);
  addRectStairs(plan);
  addRectPartitions(plan);
  addRectRoof(plan);
  addRectFurniture(plan);
  return plan.building;
}
