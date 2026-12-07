// ---- regions: floors, steps and walkable surfaces ---------------------------------------------------------------------------------
import * as THREE from "three";
import { shade } from "../../core/shared.js";
import { B } from "../../core/geometry/builder.js";
import { quad, tris } from "../../core/geometry/primitives.js";
import type { CoreWalkSurface } from "../../core/physics.js";
import { PHYS, gridAdd, walkPolyW } from "../../core/physics.js";
import { stairs } from "../../build/stairs-fixtures.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import type { RegionUnderRegion } from "../state.js";
import { ugBatch } from "../state.js";
import { ugFloorAt } from "./shapes.js";

const UG_FLOOR_SKIRT_DEPTH = 0.4,
  UG_FLOOR_SKIRT_SHADE = 0.6,
  UG_STEP_WIDTH_PAD = 0.02,
  UG_RAMP_WIDTH_PAD = 0.04,
  UG_STEP_COLOR = 0x6e665c;

function ugBeginRegionBatch(r: RegionUnderRegion) {
  B.reset();
  B.to(ugBatch(r.batch || r.zone || "cave"));
  B.occ = 0;
}

// Floor surface following the region (flat or ramp), with a short skirt.
export function ugFloor(r: RegionUnderRegion) {
  const st = r.style,
    pts = r.pts;
  ugBeginRegionBatch(r);
  const tri = THREE.ShapeUtils.triangulateShape(
    pts.map((p) => new THREE.Vector2(p[0], p[1])),
    [],
  ) as [number, number, number][];
  const V = [],
    lift = r.lift || 0;
  for (const [i, j, k] of tri) {
    const A = pts[i]!;
    let Bq = pts[j]!,
      Cq = pts[k]!;
    const facesDown =
      (Bq[0] - A[0]) * (Cq[1] - A[1]) - (Bq[1] - A[1]) * (Cq[0] - A[0]) > 0;
    if (facesDown) [Bq, Cq] = [Cq, Bq];
    for (const p of [A, Bq, Cq])
      V.push(p[0], ugFloorAt(r, p[0], p[1]) + lift, p[1]);
  }
  tris(V, r.floorC ?? st.floor, r.floorPat ?? st.floorPat, { uv: 0, occ: 0 });
  const skirtColor = shade(st.floor, UG_FLOOR_SKIRT_SHADE);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!,
      b = pts[(i + 1) % pts.length]!,
      ya = ugFloorAt(r, a[0], a[1]) + lift,
      yb = ugFloorAt(r, b[0], b[1]) + lift;
    quad(
      [b[0], yb, b[1]],
      [a[0], ya, a[1]],
      [a[0], ya - UG_FLOOR_SKIRT_DEPTH, a[1]],
      [b[0], yb - UG_FLOOR_SKIRT_DEPTH, b[1]],
      skirtColor,
      0,
      { occ: 0 },
    );
  }
}

// Steps for a ramp segment (world coords); stairs() registers the walkable ramp.
export function ugSteps(r: RegionUnderRegion) {
  const s = r.seg!,
    dx = s.b[0] - s.a[0],
    dz = s.b[1] - s.a[1],
    L = Math.hypot(dx, dz);
  const up = s.yb > s.ya,
    low = Math.min(s.ya, s.yb),
    high = Math.max(s.ya, s.yb);
  const ry = Math.atan2(up ? dx : -dx, up ? dz : -dz);
  ugBeginRegionBatch(r);
  stairs(
    (s.a[0] + s.b[0]) / 2,
    (s.a[1] + s.b[1]) / 2,
    ry,
    s.w + UG_STEP_WIDTH_PAD,
    L,
    low,
    high,
    {
      open: "none",
      c: r.stepC ?? UG_STEP_COLOR,
    },
  );
}

export function ugWalkables(r: RegionUnderRegion) {
  if (!r.walk) return;
  if (r.stairs) return; // stairs() registers its own ramp
  if (r.ramp && r.seg) {
    walkRampW(
      r.seg.a,
      r.seg.b,
      r.seg.w + UG_RAMP_WIDTH_PAD,
      r.seg.ya,
      r.seg.yb,
      "ug",
    );
    return;
  }
  walkPolyW(r.pts, r.y, null, "ug");
}

export function walkRampW(
  a: RegionPoint,
  b: RegionPoint,
  w: number,
  ya: number,
  yb: number,
  tag: string,
) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L = Math.hypot(dx, dz),
    s = -dx / L,
    c = dz / L;
  const cx = (a[0] + b[0]) / 2,
    cz = (a[1] + b[1]) / 2,
    hx = w / 2,
    hz = L / 2;
  const ex = Math.abs(c) * hx + Math.abs(s) * hz,
    ez = Math.abs(s) * hx + Math.abs(c) * hz;
  const o: CoreWalkSurface = {
    t: 1,
    cx,
    cz,
    hx,
    hz,
    c,
    s,
    y0: ya,
    y1: yb,
    tag,
    minx: cx - ex,
    maxx: cx + ex,
    minz: cz - ez,
    maxz: cz + ez,
  };
  PHYS.walks.push(o);
  gridAdd(PHYS.wgrid, o);
  return o;
}
