// ---- one wall: solid pieces, openings, timber framing, plinth and wainscot ----
import { B } from '../../core/geometry/builder.js';
import { box } from '../../core/geometry/primitives.js';
import { colBox } from '../../core/physics.js';
import { FadeGroup } from '../../core/fade_groups.js';
import { GeomBuildOptions, GeomOpening, GeomWallStyle } from '../building_state.js';
import { addWallOpening } from './opening.js';
import { addWallPlinth, addWallTimber, addWallWainscot } from './trim.js';


const WALL_PIECE_MIN_SIZE = 0.005;
const WALL_FACE_GAP = 0.02;
const WALL_CAP_COLOR = 0x2b2119;
const WALL_SEGMENT_EPSILON = 0.002;

// What every part of a wall needs: its span along x, its height range and its materials.
export interface WallPlan {
  length: number;
  bottom: number;
  top: number;
  thickness: number;
  style: GeomWallStyle;
  group: FadeGroup;
  options: GeomBuildOptions;
  openings: GeomOpening[];
  segments: Array<[number, number]>;
}

// The solid runs between openings, as [from, to] along x.
function wallSegments(length: number, openings: GeomOpening[]): Array<[number, number]> {
  const segments: Array<[number, number]> = [];
  let cursor = -length / 2;
  for (const op of openings) {
    const from = op.x - op.w / 2;
    if (from > cursor + WALL_SEGMENT_EPSILON) segments.push([cursor, from]);
    cursor = op.x + op.w / 2;
  }
  if (cursor < length / 2 - WALL_SEGMENT_EPSILON) segments.push([cursor, length / 2]);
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
  if (style.wainscot && options.ground !== undefined) addWallWainscot(plan, style.wainscot);
}

// A solid panel between two x and two heights. Interior walls are one slab; exterior walls
// are an outer and an inner layer. A panel reaching the wall top gets a dark cap.
export function addWallPiece(plan: WallPlan, xa: number, xb: number, ya: number, yb: number) {
  const { thickness: t, style, options } = plan;
  const w = xb - xa;
  const cx = (xa + xb) / 2;
  const h = yb - ya;
  if (w < WALL_PIECE_MIN_SIZE || h < WALL_PIECE_MIN_SIZE) return;
  if (options.interior) {
    box(cx, ya, 0, w, h - WALL_FACE_GAP, t, style.int, style.intPat);
  } else {
    box(cx, ya, t / 4, w, h - WALL_FACE_GAP, t / 2, style.ext, style.extPat, { ao: 0.18 });
    box(cx, ya, -t / 4, w, h - WALL_FACE_GAP, t / 2, style.int, style.intPat);
  }
  if (Math.abs(yb - plan.top) < 0.01) {
    box(cx, yb - WALL_FACE_GAP, 0, w, WALL_FACE_GAP, t, WALL_CAP_COLOR, 0);
  }
}

// The runs of wall between doors and open arches, as [from, to] along x.
// `trailing` marks the run that ends at the wall's far end.
export function wallRunsBetweenDoors(plan: WallPlan) {
  const runs: Array<{ from: number; to: number; trailing: boolean }> = [];
  let cursor = -plan.length / 2;
  for (const op of plan.openings) {
    if (op.type !== "door" && op.type !== "open") continue;
    const from = op.x - op.w / 2;
    if (from > cursor) runs.push({ from: cursor, to: from, trailing: false });
    cursor = op.x + op.w / 2;
  }
  if (cursor < plan.length / 2) runs.push({ from: cursor, to: plan.length / 2, trailing: true });
  return runs;
}
