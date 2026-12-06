// ---- one wall: solid pieces, openings, timber framing, plinth and wainscot ----
import { B } from "../../core/geometry/builder.js";
import { colBox } from "../../core/physics.js";
import type { FadeGroup } from "../../core/fade-groups.js";
import type {
  GeomBuildOptions,
  GeomOpening,
  GeomWallStyle,
} from "../../core/geometry/building-state.js";
import { addWallOpening } from "./opening.js";
import type { WallPlan } from "./wall-plan.js";
import { addWallPiece } from "./wall-plan.js";
import { addWallPlinth, addWallTimber, addWallWainscot } from "./trim.js";

const WALL_SEGMENT_EPSILON = 0.002;

// The solid runs between openings, as [from, to] along x.
function wallSegments(
  length: number,
  openings: GeomOpening[],
): Array<[number, number]> {
  const segments: Array<[number, number]> = [];
  let cursor = -length / 2;
  for (const op of openings) {
    const from = op.x - op.w / 2;
    if (from > cursor + WALL_SEGMENT_EPSILON) segments.push([cursor, from]);
    cursor = op.x + op.w / 2;
  }
  if (cursor < length / 2 - WALL_SEGMENT_EPSILON)
    segments.push([cursor, length / 2]);
  return segments;
}

export function buildWall(
  length: number,
  bottom: number,
  top: number,
  thickness: number,
  openings: GeomOpening[],
  style: GeomWallStyle,
  group: FadeGroup,
  options: GeomBuildOptions = {},
) {
  const sorted = openings.slice().sort((a, b) => a.x - b.x);
  B.to(group.batch);
  const plan: WallPlan = {
    length,
    bottom,
    top,
    thickness,
    style,
    group,
    options,
    openings: sorted,
    segments: wallSegments(length, sorted),
  };
  for (const [from, to] of plan.segments) {
    addWallPiece(plan, from, to, bottom, top);
    colBox((from + to) / 2, 0, to - from, thickness, bottom, top);
  }
  for (const op of sorted) addWallOpening(plan, op);
  if (style.timber && !options.interior) addWallTimber(plan, style.timber);
  if (style.plinth && options.ground) addWallPlinth(plan, style.plinth);
  if (style.wainscot && options.ground !== undefined)
    addWallWainscot(plan, style.wainscot);
}
