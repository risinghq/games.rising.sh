// ---- regions: building them from rectangles, segments and corridors --------------------------------------------------------------
import { PI, clamp } from "../../core/shared.js";
import { polyBounds } from "../../core/physics.js";
import { segDist } from "../../core/terrain/natural-height.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import type {
  RegionUnderOptions,
  RegionUnderRegion,
  RegionUnderShape,
} from "../state.js";
import { UGR, UGS } from "../state.js";

const UG_RAMP_MIN_RISE = 0.004,
  UG_CORRIDOR_LIFT = -0.006,
  UG_JOINT_LIFT = -0.012,
  UG_JOINT_SIDES = 8;

// Signed area: positive when the points run counter-clockwise.
function polyArea(pts: RegionPoint[]) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!,
      q = pts[(i + 1) % pts.length]!;
    area += p[0] * q[1] - q[0] * p[1];
  }
  return area / 2;
}

// The floor height at (x, z): flat, or along the ramp's axis.
export function ugFloorAt(r: RegionUnderRegion, x: number, z: number) {
  if (!r.ramp) return r.y;
  const ramp = r.ramp,
    t = clamp(
      ((x - ramp.a[0]) * ramp.dx! + (z - ramp.a[1]) * ramp.dz!) / ramp.L2!,
      0,
      1,
    );
  return ramp.ya + (ramp.yb - ramp.ya) * t;
}

// Index of the edge of the polygon nearest to the point.
function nearestEdge(pts: RegionPoint[], p: RegionPoint) {
  let nearest = 0,
    nearestDist = 1e9;
  for (let i = 0; i < pts.length; i++) {
    const d = segDist(p[0], p[1], pts[i]!, pts[(i + 1) % pts.length]!);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = i;
    }
  }
  return nearest;
}

export function ugRegion(o: RegionUnderOptions) {
  const r = {
    wall: true,
    floor: true,
    walk: true,
    h: 2.6,
    ceil: Infinity,
    style: UGS.earth,
    zone: "tunnels",
    open: [],
    lift: 0,
    ...o,
  } as RegionUnderRegion;
  // counter-clockwise: interior on the left
  if (polyArea(r.pts) < 0) r.pts = r.pts.slice().reverse();
  polyBounds(r, r.pts);
  if (r.ramp) {
    const ramp = r.ramp;
    ramp.dx = ramp.b[0] - ramp.a[0];
    ramp.dz = ramp.b[1] - ramp.a[1];
    ramp.L2 = ramp.dx * ramp.dx + ramp.dz * ramp.dz;
  }
  // edges nearest these points stay open (no wall)
  for (const p of o.openAt || []) r.open.push(nearestEdge(r.pts, p));
  UGR.push(r);
  return r;
}

export function ugRect(
  cx: number,
  cz: number,
  w: number,
  d: number,
  o: RegionUnderShape & { y: number },
) {
  const x0 = cx - w / 2,
    x1 = cx + w / 2,
    z0 = cz - d / 2,
    z1 = cz + d / 2;
  return ugRegion({
    ...o,
    pts: [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
  });
}

// A straight passage of width w from a to b, rising from ya to yb.
export function ugSeg(
  a: RegionPoint,
  b: RegionPoint,
  w: number,
  ya: number,
  yb: number,
  o: RegionUnderShape = {},
) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L = Math.hypot(dx, dz),
    px = ((-dz / L) * w) / 2,
    pz = ((dx / L) * w) / 2;
  const pts: RegionPoint[] = [
    [a[0] + px, a[1] + pz],
    [b[0] + px, b[1] + pz],
    [b[0] - px, b[1] - pz],
    [a[0] - px, a[1] - pz],
  ];
  const ramp = Math.abs(yb - ya) > UG_RAMP_MIN_RISE ? { a, b, ya, yb } : null;
  return ugRegion({ ...o, pts, y: ya, ramp, seg: { a, b, w, ya, yb } });
}

// An octagonal plate that fills the outside of a bend.
function ugJoint(
  p: RegionPoint,
  w: number,
  y: number,
  o: RegionUnderShape = {},
) {
  const step = (2 * PI) / UG_JOINT_SIDES,
    half = step / 2;
  const R = w / 2 / Math.cos(half);
  const pts: RegionPoint[] = [];
  for (let k = 0; k < UG_JOINT_SIDES; k++) {
    const ang = half + k * step;
    pts.push([p[0] + Math.cos(ang) * R, p[1] + Math.sin(ang) * R]);
  }
  return ugRegion({ ...o, pts, y, lift: UG_JOINT_LIFT });
}

// A passage along a polyline; ys = floor height at each point; stairs: indices of segments built as steps.
export function ugCorridor(
  pts: RegionPoint[],
  ys: number[],
  w: number,
  o: RegionUnderShape & { stairs?: number[] } = {},
) {
  const stairs = o.stairs || [];
  const out: RegionUnderRegion[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    out.push(
      ugSeg(pts[i]!, pts[i + 1]!, w, ys[i]!, ys[i + 1]!, {
        ...o,
        lift: UG_CORRIDOR_LIFT,
        stairs: stairs.includes(i),
      }),
    );
    // joints fill the outside of bends; never at the top of a stair, where a flat plate would trip you
    const topOfStair =
      (stairs.includes(i - 1) && ys[i]! > ys[i - 1]!) ||
      (stairs.includes(i) && ys[i]! > ys[i + 1]!);
    if (i > 0 && !topOfStair)
      out.push(ugJoint(pts[i]!, w, ys[i]!, { ...o, stairs: false }));
  }
  return out;
}
