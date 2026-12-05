// ============================================================================
//  Physics world: oriented-box & circle colliders, walkable surfaces
//  (flat polygons with holes, ramps), terrain heightfield, water.
// ============================================================================
import { CoreVec2 } from "./shared.js";
import { B } from "./geometry/builder.js";

export interface CoreBounds {
  minx: number;
  maxx: number;
  minz: number;
  maxz: number;
}
interface CoreGridItem extends CoreBounds {
  _st?: number;
}
type CoreGrid<T extends CoreGridItem> = Map<number, T[]>;
interface CoreOrientedBox {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  c: number;
  s: number;
  y0: number;
  y1: number;
}
export interface CoreBoxCollider extends CoreGridItem, CoreOrientedBox {
  t: 0;
  tag?: string;
  off?: boolean;
}
export interface CoreCircleCollider extends CoreGridItem {
  t: 1;
  cx: number;
  cz: number;
  r: number;
  y0: number;
  y1: number;
  tag?: string;
  off?: boolean;
}
export type CoreCollider = CoreBoxCollider | CoreCircleCollider;
export interface CoreWalkPoly extends CoreGridItem {
  t: 0;
  pts: CoreVec2[];
  holes: CoreVec2[][] | null;
  y: number;
  tag?: string;
}
interface CoreWalkRamp extends CoreGridItem, CoreOrientedBox {
  t: 1;
  tag?: string;
}
export type CoreWalkSurface = CoreWalkPoly | CoreWalkRamp;
interface CorePhysics {
  cs: number;
  cgrid: CoreGrid<CoreCollider>;
  wgrid: CoreGrid<CoreWalkSurface>;
  cols: CoreCollider[];
  walks: CoreWalkSurface[];
  stamp: number;
}

export const STEP = 0.48,
  HEADROOM = 1.75,
  DROP = 0.7;
export const WATER_Y = -0.42;
export const PHYS: CorePhysics = {
  cs: 4,
  cgrid: new Map(),
  wgrid: new Map(),
  cols: [],
  walks: [],
  stamp: 1,
};
const gkey = (gx: number, gz: number): number => (gx + 512) * 1024 + (gz + 512);

export function gridAdd<T extends CoreGridItem>(
  grid: CoreGrid<T>,
  item: T,
): void {
  const cs = PHYS.cs;
  for (
    let gx = Math.floor(item.minx / cs);
    gx <= Math.floor(item.maxx / cs);
    gx++
  )
    for (
      let gz = Math.floor(item.minz / cs);
      gz <= Math.floor(item.maxz / cs);
      gz++
    ) {
      const k = gkey(gx, gz);
      let a = grid.get(k);
      if (!a) {
        a = [];
        grid.set(k, a);
      }
      a.push(item);
    }
}
export function gridRemove<T extends CoreGridItem>(
  grid: CoreGrid<T>,
  item: CoreBounds,
): void {
  const cs = PHYS.cs;
  for (
    let gx = Math.floor(item.minx / cs);
    gx <= Math.floor(item.maxx / cs);
    gx++
  )
    for (
      let gz = Math.floor(item.minz / cs);
      gz <= Math.floor(item.maxz / cs);
      gz++
    ) {
      const a = grid.get(gkey(gx, gz));
      if (!a) continue;
      const held: readonly CoreBounds[] = a;
      const i = held.indexOf(item);
      if (i >= 0) a.splice(i, 1);
    }
}
// take a collider or a walkable surface back out of the physics world
function physRemove(o: CoreCollider | CoreWalkSurface): void {
  const cols: readonly CoreBounds[] = PHYS.cols,
    walks: readonly CoreBounds[] = PHYS.walks;
  let i = cols.indexOf(o);
  if (i >= 0) {
    PHYS.cols.splice(i, 1);
    gridRemove(PHYS.cgrid, o);
    return;
  }
  i = walks.indexOf(o);
  if (i >= 0) {
    PHYS.walks.splice(i, 1);
    gridRemove(PHYS.wgrid, o);
  }
}
export function gridQuery<T extends CoreGridItem>(
  grid: CoreGrid<T>,
  x: number,
  z: number,
  r: number,
  out: T[],
): T[] {
  out.length = 0;
  const cs = PHYS.cs,
    st = ++PHYS.stamp;
  for (let gx = Math.floor((x - r) / cs); gx <= Math.floor((x + r) / cs); gx++)
    for (
      let gz = Math.floor((z - r) / cs);
      gz <= Math.floor((z + r) / cs);
      gz++
    ) {
      const a = grid.get(gkey(gx, gz));
      if (!a) continue;
      for (const it of a)
        if (it._st !== st) {
          it._st = st;
          out.push(it);
        }
    }
  return out;
}

// world-space collider: oriented box, local x axis = (c, s) in the xz plane
export function addColW(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  c: number,
  s: number,
  y0: number,
  y1: number,
  tag?: string,
): CoreBoxCollider {
  const ex = Math.abs(c) * hx + Math.abs(s) * hz,
    ez = Math.abs(s) * hx + Math.abs(c) * hz;
  const o: CoreBoxCollider = {
    t: 0,
    cx,
    cz,
    hx,
    hz,
    c,
    s,
    y0,
    y1,
    tag,
    minx: cx - ex,
    maxx: cx + ex,
    minz: cz - ez,
    maxz: cz + ez,
  };
  PHYS.cols.push(o);
  gridAdd(PHYS.cgrid, o);
  return o;
}
export function addCircW(
  x: number,
  z: number,
  r: number,
  y0: number,
  y1: number,
  tag?: string,
): CoreCircleCollider {
  const o: CoreCircleCollider = {
    t: 1,
    cx: x,
    cz: z,
    r,
    y0,
    y1,
    tag,
    minx: x - r,
    maxx: x + r,
    minz: z - r,
    maxz: z + r,
  };
  PHYS.cols.push(o);
  gridAdd(PHYS.cgrid, o);
  return o;
}
// frame-coordinate helpers (use the Builder's current matrix)
export function colBox(
  x: number,
  z: number,
  w: number,
  d: number,
  y0: number,
  y1: number,
  ry = 0,
  tag?: string,
): CoreBoxCollider {
  const p = B.wp(x, 0, z);
  const ax = B.wdir(Math.cos(ry), 0, -Math.sin(ry));
  const yb = B.m.elements[13];
  return addColW(p.x, p.z, w / 2, d / 2, ax.x, ax.z, y0 + yb, y1 + yb, tag);
}
export function colCirc(
  x: number,
  z: number,
  r: number,
  y0: number,
  y1: number,
  tag?: string,
): CoreCircleCollider {
  const p = B.wp(x, 0, z);
  const yb = B.m.elements[13];
  return addCircW(p.x, p.z, r, y0 + yb, y1 + yb, tag);
}
export function polyBounds(o: CoreBounds, pts: readonly CoreVec2[]): void {
  o.minx = Infinity;
  o.maxx = -Infinity;
  o.minz = Infinity;
  o.maxz = -Infinity;
  for (const p of pts) {
    o.minx = Math.min(o.minx, p[0]);
    o.maxx = Math.max(o.maxx, p[0]);
    o.minz = Math.min(o.minz, p[1]);
    o.maxz = Math.max(o.maxz, p[1]);
  }
}
export function walkPolyW(
  pts: CoreVec2[],
  y: number,
  holes: CoreVec2[][] | null | undefined,
  tag?: string,
): CoreWalkPoly {
  const o: CoreWalkPoly = {
    t: 0,
    pts,
    holes: holes || null,
    y,
    tag,
    minx: Infinity,
    maxx: -Infinity,
    minz: Infinity,
    maxz: -Infinity,
  };
  polyBounds(o, pts);
  PHYS.walks.push(o);
  gridAdd(PHYS.wgrid, o);
  return o;
}
export function walkPoly(
  pts: CoreVec2[],
  y: number,
  holes?: CoreVec2[][] | null,
  tag?: string,
): CoreWalkPoly {
  const tf = (p: CoreVec2): CoreVec2 => {
    const v = B.wp(p[0], 0, p[1]);
    return [v.x, v.z];
  };
  return walkPolyW(
    pts.map(tf),
    y + B.m.elements[13],
    holes ? holes.map((h) => h.map(tf)) : null,
    tag,
  );
}
export function rectPts(
  x: number,
  z: number,
  w: number,
  d: number,
): CoreVec2[] {
  return [
    [x - w / 2, z - d / 2],
    [x + w / 2, z - d / 2],
    [x + w / 2, z + d / 2],
    [x - w / 2, z + d / 2],
  ];
}
export function walkRect(
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  holes?: CoreVec2[][] | null,
  tag?: string,
): CoreWalkPoly {
  return walkPoly(rectPts(x, z, w, d), y, holes, tag);
}
// ramp: rises along local +z from y0 (at -len/2) to y1 (at +len/2)
export function walkRamp(
  x: number,
  z: number,
  w: number,
  len: number,
  y0: number,
  y1: number,
  ry = 0,
  tag?: string,
): CoreWalkRamp {
  const p = B.wp(x, 0, z),
    ax = B.wdir(Math.cos(ry), 0, -Math.sin(ry)),
    yb = B.m.elements[13];
  const hx = w / 2,
    hz = len / 2,
    c = ax.x,
    s = ax.z;
  const ex = Math.abs(c) * hx + Math.abs(s) * hz,
    ez = Math.abs(s) * hx + Math.abs(c) * hz;
  const o: CoreWalkRamp = {
    t: 1,
    cx: p.x,
    cz: p.z,
    hx,
    hz,
    c,
    s,
    y0: y0 + yb,
    y1: y1 + yb,
    tag,
    minx: p.x - ex,
    maxx: p.x + ex,
    minz: p.z - ez,
    maxz: p.z + ez,
  };
  PHYS.walks.push(o);
  gridAdd(PHYS.wgrid, o);
  return o;
}
export function pip(pts: readonly CoreVec2[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0],
      zi = pts[i][1],
      xj = pts[j][0],
      zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside;
  }
  return inside;
}
export function walkHeight(
  s: CoreWalkSurface,
  x: number,
  z: number,
): number | null {
  if (x < s.minx || x > s.maxx || z < s.minz || z > s.maxz) return null;
  if (s.t === 1) {
    const dx = x - s.cx,
      dz = z - s.cz;
    const lx = dx * s.c + dz * s.s,
      lz = -dx * s.s + dz * s.c;
    if (Math.abs(lx) > s.hx || Math.abs(lz) > s.hz) return null;
    return s.y0 + (s.y1 - s.y0) * (lz / (2 * s.hz) + 0.5);
  }
  if (!pip(s.pts, x, z)) return null;
  if (s.holes) for (const h of s.holes) if (pip(h, x, z)) return null;
  return s.y;
}
