import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, slab } from "../../core/geometry/primitives.js";
import { rectPts, walkPoly, walkRect } from "../../core/physics.js";
import { addCarve } from "../../core/terrain/carves.js";
import type { GeomColor, GeomVec2 } from "../../props/context.js";
import { WOOD } from "../../props/context.js";
import type {
  GeomCellar,
  GeomRectSpec,
} from "../../core/geometry/building-state.js";
import { railing } from "../stairs-fixtures.js";
import type { RectPlan } from "./model.js";
import {
  DEFAULT_FOUNDATION_DEPTH,
  FOUNDATION_STONE,
  WALL_SIDES,
} from "./model.js";

const FLOOR_BOARD_THICKNESS = 0.06;
const FOUNDATION_RING_OVERHANG = 0.06;
const CELLAR_SLAB_THICKNESS = 0.3;
export const UPPER_SLAB_THICKNESS = 0.24;
const DOOR_STEP_COLOR = 0x9a948a;
const DOOR_STEP = {
  reach: 0.3,
  depth: 0.55,
  widthPad: 0.5,
  thresholdPad: 0.1,
  thresholdDepth: 0.25,
};

function groundFloorColor(spec: GeomRectSpec): GeomColor {
  return spec.floorC ?? WOOD.mid;
}

// Foundation and the ground-floor boards. A cellar leaves a hollow ring and a stairwell hole.
export function addRectFoundationAndFloor(plan: RectPlan) {
  const { spec, building } = plan;
  building.frame();
  B.to(building.base.batch);
  if (spec.cellar) addCellarFoundation(plan, spec.cellar);
  else addSolidFoundation(plan);
}

function addSolidFoundation(plan: RectPlan) {
  const { spec, width, depth, levels, innerWidth, innerDepth } = plan;
  const depthBelow = spec.foundDepth ?? DEFAULT_FOUNDATION_DEPTH;
  const ground = levels[0]!;
  box(
    0,
    -depthBelow,
    0,
    width + 0.12,
    depthBelow + ground - FLOOR_BOARD_THICKNESS,
    depth + 0.12,
    spec.found ?? FOUNDATION_STONE,
    PAT.STONE,
  );
  box(
    0,
    ground - FLOOR_BOARD_THICKNESS,
    0,
    innerWidth,
    FLOOR_BOARD_THICKNESS,
    innerDepth,
    groundFloorColor(spec),
    spec.floorPat ?? PAT.PLANK,
  );
  walkRect(0, 0, innerWidth + 0.02, innerDepth + 0.02, ground);
}

function addCellarFoundation(plan: RectPlan, cellar: GeomCellar) {
  const {
    spec,
    building,
    width,
    depth,
    wallThickness: t,
    levels,
    innerWidth,
    innerDepth,
  } = plan;
  const stone = spec.found ?? FOUNDATION_STONE;
  const ringThickness = t + FOUNDATION_RING_OVERHANG;
  const ground = levels[0]!;
  const ringHeight =
    DEFAULT_FOUNDATION_DEPTH + ground - FOUNDATION_RING_OVERHANG;
  for (const sz of [-1, 1]) {
    box(
      0,
      -DEFAULT_FOUNDATION_DEPTH,
      sz * (depth / 2 - ringThickness / 2 + FOUNDATION_RING_OVERHANG),
      width + 0.12,
      ringHeight,
      ringThickness,
      stone,
      PAT.STONE,
    );
  }
  for (const sx of [-1, 1]) {
    box(
      sx * (width / 2 - ringThickness / 2 + FOUNDATION_RING_OVERHANG),
      -DEFAULT_FOUNDATION_DEPTH,
      0,
      ringThickness,
      ringHeight,
      depth - 2 * ringThickness + 0.14,
      stone,
      PAT.STONE,
    );
  }
  const [hx0, hz0, hx1, hz1] = cellar.hole;
  const hole: GeomVec2[] = [
    [hx0, hz0],
    [hx1, hz0],
    [hx1, hz1],
    [hx0, hz1],
  ];
  slab(
    rectPts(0, 0, innerWidth, innerDepth),
    [hole],
    ground - CELLAR_SLAB_THICKNESS,
    CELLAR_SLAB_THICKNESS,
    groundFloorColor(spec),
    spec.floorPat ?? PAT.PLANK,
  );
  walkPoly(rectPts(0, 0, innerWidth + 0.02, innerDepth + 0.02), ground, [hole]);
  addCarve(hole.map((p) => building.local(p[0], p[1])));
  B.to(building.furnGroup(0).batch);
  B.occ = 0;
  for (const r of cellar.rails || []) railing(r[0], r[1], r[2], r[3], ground);
  B.occ = 1;
  B.to(building.base.batch);
}

// Walkable thresholds at each ground-floor door, and a stone step outside.
export function addRectDoorSteps(plan: RectPlan) {
  const { spec, building, wallThickness: t, levels } = plan;
  const ground = levels[0]!;
  for (const side of WALL_SIDES) {
    for (const e of (spec.open && spec.open[side]) || []) {
      if (e[0] !== 0 || e[1].type !== "door") continue;
      const sd = plan.sides[side];
      building.frame();
      B.push(sd.pos[0], 0, sd.pos[1], sd.ry);
      B.to(building.base.batch);
      const x = sd.conv(e[1].x);
      const doorWidth = e[1].w;
      walkRect(
        x,
        0.1,
        doorWidth + DOOR_STEP.thresholdPad,
        t + DOOR_STEP.thresholdDepth,
        ground,
      );
      box(
        x,
        0,
        t / 2 + DOOR_STEP.reach,
        doorWidth + DOOR_STEP.widthPad,
        ground * 0.5,
        DOOR_STEP.depth,
        DOOR_STEP_COLOR,
        PAT.STONE,
      );
      walkRect(
        x,
        t / 2 + DOOR_STEP.reach,
        doorWidth + DOOR_STEP.widthPad,
        DOOR_STEP.depth,
        ground * 0.5,
      );
      B.pop();
    }
  }
}

// Each upper floor is a slab with a hole where a stair arrives from below.
export function addRectUpperSlabs(plan: RectPlan) {
  const { spec, building, levels, levelCount, innerWidth, innerDepth } = plan;
  for (let floor = 1; floor < levelCount; floor++) {
    building.frame();
    const group = building.slabGroup(floor);
    B.to(group.batch);
    B.occ = 0;
    const holes = (spec.stairs || [])
      .filter((st) => st.from === floor - 1)
      .map((st) =>
        rectPts(
          st.hx ?? st.x,
          st.hz ?? st.z,
          st.hw ?? st.holeW ?? st.w + 0.3,
          st.hl ?? st.len,
        ),
      );
    const outer = rectPts(0, 0, innerWidth, innerDepth);
    slab(
      outer,
      holes,
      levels[floor]! - UPPER_SLAB_THICKNESS,
      UPPER_SLAB_THICKNESS,
      spec.floorUpC ?? WOOD.light,
      PAT.PLANK,
    );
    walkPoly(outer, levels[floor]!, holes);
    B.occ = 1;
  }
}
