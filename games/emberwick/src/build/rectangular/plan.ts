// ---- a rectangular building, built phase by phase: walls, floors, stairs, roof, furniture ----
import { DEG } from "../../core/shared.js";
import { rectPts } from "../../core/physics.js";
import { addPad, padLevel } from "../../core/terrain/pads.js";
import type { GeomVec2 } from "../../props/context.js";
import type { GeomRectSpec } from "../../core/geometry/building-state.js";
import { Building } from "../../core/geometry/building-state.js";
import type { RectPlan } from "./model.js";
import { rectSides } from "./model.js";
import { addRectWalls } from "./walls.js";
import {
  addRectDoorSteps,
  addRectFoundationAndFloor,
  addRectUpperSlabs,
} from "./floors.js";
import { addRectPartitions, addRectStairs } from "./interior.js";
import { addRectFurniture, addRectRoof } from "./roof.js";

const DEFAULT_WALL_THICKNESS = 0.3;

// Levels the ground, lays the pad and creates the building with its footprint and zones.
function planRect(spec: GeomRectSpec): RectPlan {
  const width = spec.w;
  const depth = spec.d;
  const wallThickness = spec.t ?? DEFAULT_WALL_THICKNESS;
  const ry = (spec.rot || 0) * DEG;
  if (spec.y === undefined)
    spec.y = padLevel(spec.x, spec.z, ry, width / 2, depth / 2);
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
  building.zone = rectPts(0, 0, innerWidth - 0.1, innerDepth - 0.1).map(
    toWorld,
  );
  building.zoneOut = rectPts(0, 0, innerWidth + 0.25, innerDepth + 0.25).map(
    toWorld,
  );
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
