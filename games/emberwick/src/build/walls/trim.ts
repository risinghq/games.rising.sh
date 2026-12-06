import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { box } from "../../core/geometry/primitives.js";
import type { GeomColor } from "../../props/context.js";
import type { GeomWallStyle } from "../../core/geometry/building-state.js";
import type { WallPlan } from "./wall-plan.js";
import { wallRunsBetweenDoors } from "./wall-plan.js";

const TIMBER_FACE_OFFSET = 0.025;

// Exterior half-timbering: sill and top rails, posts beside openings and between them, and
// braces across the mid-sized runs.
export function addWallTimber(plan: WallPlan, timber: GeomColor) {
  const { length, bottom, top, thickness, style, options, openings, segments } =
    plan;
  const z = thickness / 2 + TIMBER_FACE_OFFSET;
  const railBottom =
    bottom + (style.plinth && options.ground ? style.plinth.h : 0.0);
  box(0, railBottom, z, length, 0.14, 0.05, timber, PAT.PLANK);
  box(0, top - 0.16, z, length, 0.16, 0.05, timber, PAT.PLANK);
  const posts = new Set([-length / 2 + 0.07, length / 2 - 0.07]);
  for (const op of openings) {
    if (op.type === "open") continue;
    posts.add(op.x - op.w / 2 - 0.07);
    posts.add(op.x + op.w / 2 + 0.07);
  }
  for (const [from, to] of segments) {
    const w = to - from;
    const inner = Math.floor(w / 1.4);
    for (let k = 1; k <= inner; k++) posts.add(from + (k * w) / (inner + 1));
    if (w > 1.2 && w < 3.2 && !options.noBraces)
      addWallBraces(from, to, railBottom, top, z, timber);
  }
  for (const op of openings) {
    if (op.type === "window") {
      box(
        op.x,
        bottom + op.b - 0.2,
        z,
        op.w + 0.3,
        0.1,
        0.05,
        timber,
        PAT.PLANK,
      );
    }
  }
  for (const px of posts) {
    if (px > -length / 2 - 0.01 && px < length / 2 + 0.01) {
      box(px, railBottom, z, 0.13, top - railBottom, 0.05, timber, PAT.PLANK);
    }
  }
}

// Two diagonal braces leaning in from either end of a run.
function addWallBraces(
  from: number,
  to: number,
  railBottom: number,
  top: number,
  z: number,
  timber: GeomColor,
) {
  const w = to - from;
  const len = Math.hypot(w * 0.5, top - railBottom - 0.3);
  const ang = Math.atan2(top - railBottom - 0.3, w * 0.5);
  const y = (railBottom + 0.14 + top - 0.16) / 2 - 0.03;
  box(from + w * 0.25, y, z, len * 0.92, 0.1, 0.05, timber, PAT.PLANK, {
    rz: ang * 0.97,
  });
  box(to - w * 0.25, y, z, len * 0.92, 0.1, 0.05, timber, PAT.PLANK, {
    rz: -ang * 0.97,
  });
}

// A stone skirt on the outer face of a ground-floor wall, broken at doors and arches.
// Only runs before a door carry uv:0; the last run keeps the default.
export function addWallPlinth(
  plan: WallPlan,
  plinth: NonNullable<GeomWallStyle["plinth"]>,
) {
  const { bottom, thickness } = plan;
  for (const run of wallRunsBetweenDoors(plan)) {
    box(
      (run.from + run.to) / 2,
      bottom - 0.05,
      thickness / 2 + 0.03,
      run.to - run.from,
      plinth.h + 0.05,
      0.1,
      plinth.c,
      plinth.pat ?? PAT.STONE,
      run.trailing ? undefined : { uv: 0 },
    );
  }
}

// Panelling on the inner face, from the floor of this storey, broken at doors and arches.
export function addWallWainscot(plan: WallPlan, color: GeomColor) {
  const floorY = plan.bottom + (plan.options.floorY ?? 0);
  for (const run of wallRunsBetweenDoors(plan)) {
    box(
      (run.from + run.to) / 2,
      floorY,
      -plan.thickness / 2 - 0.015,
      run.to - run.from,
      0.95,
      0.03,
      color,
      PAT.PLANK,
    );
  }
}
