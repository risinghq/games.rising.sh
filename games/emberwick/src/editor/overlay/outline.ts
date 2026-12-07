// ---- the shape an object is drawn round with ---------------------------------------------------
import { TAU } from "../../core/shared.js";
import type { EditorHandle, EditorPoint } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";

const DEFAULT_CIRCLE_SEGMENTS = 48;
const SMALL_OUTLINE_SEGMENTS = 36;
const LARGE_OUTLINE_SEGMENTS = 72;
const LARGE_OUTLINE_RADIUS = 6;
const OUTLINE_RADIUS_MARGIN = 0.25;
const MIN_OUTLINE_RADIUS = 0.45;
const BUILDING_OUTLINE_PAD = 0.35;
const FOOTPRINT_OUTLINE_PAD = 0.3;
// Pushing a polygon corner out by d along the centroid ray widens each edge by about d.
const POLYGON_CORNER_PAD_FACTOR = 1.41;

export const edCircle = (
  x: number,
  z: number,
  r: number,
  segments = DEFAULT_CIRCLE_SEGMENTS,
): EditorPoint[] => {
  const out: EditorPoint[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TAU;
    out.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
  }
  return out;
};

export interface EditorOutline {
  pts: EditorPoint[];
  closed: boolean;
  w?: number;
  pad?: number;
}

export function edOutline(h: EditorHandle): EditorOutline | null {
  const o = h.o;
  if (!o) return null;
  const K = AK[h.obj.kind];
  if (!K) return null;
  if (K.multi)
    return {
      pts: o.pts!,
      closed: false,
      w: h.obj.kind === "path" ? o.P.width! : K.r * 2,
    };
  if (h.building) {
    return {
      pts: h.building.footprint as EditorPoint[],
      closed: true,
      pad: BUILDING_OUTLINE_PAD,
    };
  }
  if (h.fp)
    return {
      pts: h.fp as EditorPoint[],
      closed: true,
      pad: FOOTPRINT_OUTLINE_PAD,
    };
  const r = (K.pickR ? K.pickR(o.P) : K.r) + OUTLINE_RADIUS_MARGIN;
  const segments =
    r > LARGE_OUTLINE_RADIUS ? LARGE_OUTLINE_SEGMENTS : SMALL_OUTLINE_SEGMENTS;
  return {
    pts: edCircle(o.x, o.z, Math.max(MIN_OUTLINE_RADIUS, r), segments),
    closed: true,
  };
}

function polygonCentroid(pts: EditorPoint[]): EditorPoint {
  let cx = 0;
  let cz = 0;
  for (const [x, z] of pts) {
    cx += x;
    cz += z;
  }
  return [cx / pts.length, cz / pts.length];
}

// Push a convex polygon out by d.
export function padPoly(pts: EditorPoint[], d: number): EditorPoint[] {
  const [cx, cz] = polygonCentroid(pts);
  return pts.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    return [
      x + (dx / len) * d * POLYGON_CORNER_PAD_FACTOR,
      z + (dz / len) * d * POLYGON_CORNER_PAD_FACTOR,
    ] as EditorPoint;
  });
}
