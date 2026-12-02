// ---- regions ---------------------------------------------------------------------
function polyArea(pts: RegionPoint[]) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function ugFloorAt(r: RegionUnderRegion, x: number, z: number) {
  if (!r.ramp) return r.y;
  const q = r.ramp, t = clamp(((x - q.a[0]) * q.dx! + (z - q.a[1]) * q.dz!) / q.L2!, 0, 1);
  return q.ya + (q.yb - q.ya) * t;
}
function ugRegion(o: RegionUnderOptions) {
  const r = { wall: true, floor: true, walk: true, h: 2.6, ceil: Infinity, style: UGS.earth, zone: 'tunnels', open: [], lift: 0, ...o } as RegionUnderRegion;
  if (polyArea(r.pts) < 0) r.pts = r.pts.slice().reverse();          // counter-clockwise: interior on the left
  polyBounds(r, r.pts);
  if (r.ramp) { const q = r.ramp; q.dx = q.b[0] - q.a[0]; q.dz = q.b[1] - q.a[1]; q.L2 = q.dx * q.dx + q.dz * q.dz; }
  for (const p of o.openAt || []) {   // edges nearest these points stay open (no wall)
    let bi = 0, bd = 1e9;
    for (let i = 0; i < r.pts.length; i++) { const d = segDist(p[0], p[1], r.pts[i], r.pts[(i + 1) % r.pts.length]); if (d < bd) { bd = d; bi = i; } }
    r.open.push(bi);
  }
  UGR.push(r);
  return r;
}
function ugRect(cx: number, cz: number, w: number, d: number, o: RegionUnderShape & { y: number }) { return ugRegion({ ...o, pts: [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]] }); }
function ugSeg(a: RegionPoint, b: RegionPoint, w: number, ya: number, yb: number, o: RegionUnderShape = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), px = (-dz / L) * w / 2, pz = (dx / L) * w / 2;
  const pts: RegionPoint[] = [[a[0] + px, a[1] + pz], [b[0] + px, b[1] + pz], [b[0] - px, b[1] - pz], [a[0] - px, a[1] - pz]];
  return ugRegion({ ...o, pts, y: ya, ramp: Math.abs(yb - ya) > 0.004 ? { a, b, ya, yb } : null, seg: { a, b, w, ya, yb } });
}
function ugJoint(p: RegionPoint, w: number, y: number, o: RegionUnderShape = {}) {
  const R = w / 2 / Math.cos(PI / 8), pts: RegionPoint[] = [];
  for (let k = 0; k < 8; k++) { const ang = PI / 8 + k * PI / 4; pts.push([p[0] + Math.cos(ang) * R, p[1] + Math.sin(ang) * R]); }
  return ugRegion({ ...o, pts, y, lift: -0.012 });
}
// a passage along a polyline; ys = floor height at each point; stairs: indices of segments built as steps
function ugCorridor(pts: RegionPoint[], ys: number[], w: number, o: RegionUnderShape & { stairs?: number[] } = {}) {
  const out: RegionUnderRegion[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    out.push(ugSeg(pts[i], pts[i + 1], w, ys[i], ys[i + 1], { ...o, lift: -0.006, stairs: (o.stairs || []).includes(i) }));
    // joints fill the outside of bends; never at the top of a stair, where a flat plate would trip you
    const st = o.stairs || [], topOfStair = (st.includes(i - 1) && ys[i] > ys[i - 1]) || (st.includes(i) && ys[i] > ys[i + 1]);
    if (i > 0 && !topOfStair) out.push(ugJoint(pts[i], w, ys[i], { ...o, stairs: false }));
  }
  return out;
}
function ugInside(x: number, z: number, yRef: number, except: RegionUnderRegion) {
  for (const r of UGR) {
    if (r === except || r.portal === false || x < r.minx || x > r.maxx || z < r.minz || z > r.maxz) continue;
    if (!pip(r.pts, x, z)) continue;
    if (Math.abs(ugFloorAt(r, x, z) - yRef) < 0.8) return r;
  }
  return null;
}
// the region a character at (x, y, z) is standing in
function ugRegionAt(x: number, z: number, y: number, tol = 1.7) {
  let best: RegionUnderRegion | null = null, bd = tol;
  for (const r of UGR) {
    if (r.portal || x < r.minx || x > r.maxx || z < r.minz || z > r.maxz || !pip(r.pts, x, z)) continue;
    const d = Math.abs(y - ugFloorAt(r, x, z)) - (r.lift || 0) * 8;   // rooms win over the corridor ends poking into them
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

// ---- walls, floors, steps --------------------------------------------------------------
function ugWallPrism(a: RegionPoint, b: RegionPoint, nix: number, niz: number, T: number, ya: number, yb: number, ta: number, tb: number, st: RegionUnderStyle, kind = 1) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, k = (yb - ya) / L2;
  B.ud = { fy: ya - k * (dx * a[0] + dz * a[1]), ax: k * dx, az: k * dz, nx: nix, nz: niz, k: kind };
  const ox = -nix * T, oz = -niz * T, bot = Math.min(ya, yb) - 0.45;
  const A0: CoreVec3 = [a[0], bot, a[1]], B0: CoreVec3 = [b[0], bot, b[1]], A1: CoreVec3 = [a[0], ta, a[1]], B1: CoreVec3 = [b[0], tb, b[1]];
  const A0o: CoreVec3 = [a[0] + ox, bot, a[1] + oz], B0o: CoreVec3 = [b[0] + ox, bot, b[1] + oz], A1o: CoreVec3 = [a[0] + ox, ta, a[1] + oz], B1o: CoreVec3 = [b[0] + ox, tb, b[1] + oz];
  const oo: CoreEmitOpts = { occ: 0, uv: 0 };
  quad(A0, B0, B1, A1, st.wall, st.pat, oo);          // inner face
  quad(B0o, A0o, A1o, B1o, st.out, st.pat, oo);       // outer face
  quad(A1, B1, B1o, A1o, st.top, PAT.NOISE, oo);      // top (section colour)
  quad(A0o, A0, A1, A1o, st.out, st.pat, oo);
  quad(B0, B0o, B1o, B1, st.out, st.pat, oo);
  quad(A0o, B0o, B0, A0, st.top, 0, oo);
  B.ud = UD0;
}
function ugWall(r: RegionUnderRegion, a: RegionPoint, b: RegionPoint, nix: number, niz: number) {
  const st = r.style, T = r.T ?? st.T;
  const ya = ugFloorAt(r, a[0], a[1]), yb = ugFloorAt(r, b[0], b[1]);
  const ta = Math.min(ya + r.h, r.ceil), tb = Math.min(yb + r.h, r.ceil);
  if (ta < ya + 0.05 && tb < yb + 0.05) return;
  ugWallPrism(a, b, nix, niz, T, ya, yb, Math.max(ta, ya + 0.05), Math.max(tb, yb + 0.05), st);
  (UGP.walls || (UGP.walls = [])).push([a, b]);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  addColW((a[0] + b[0]) / 2 - nix * T / 2, (a[1] + b[1]) / 2 - niz * T / 2, L / 2, T / 2, ux, uz, Math.min(ya, yb) - 0.5, Math.max(ta, tb), 'ug');
  if (r.onWall) r.onWall(r, a, b, nix, niz, ya, yb);
}
function ugBuildWalls() {
  for (const r of UGR) {
    if (!r.wall) continue;
    B.reset(); B.to(ugBatch(r.batch || r.zone || 'cave')); B.occ = 0;
    const n = r.pts.length, runs = [];
    for (let i = 0; i < n; i++) {
      const a = r.pts[i], b = r.pts[(i + 1) % n];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nix = -uz, niz = ux;
      const segs = [];
      if (!r.open.includes(i)) {
        const ns = Math.max(1, Math.round(L / 0.05));
        let st = -1;
        for (let k = 0; k <= ns; k++) {
          let wall = false;
          if (k < ns) {
            const t = ((k + 0.5) * L) / ns, qx = a[0] + ux * t, qz = a[1] + uz * t;
            wall = !ugInside(qx - nix * 0.07, qz - niz * 0.07, ugFloorAt(r, qx, qz), r);
          }
          if (wall && st < 0) st = (k * L) / ns;
          if (!wall && st >= 0) { segs.push([st, (k * L) / ns]); st = -1; }
        }
      }
      runs.push({ segs, L, nix, niz, ux, uz });
      for (const [t0, t1] of segs) if (t1 - t0 > 0.05) ugWall(r, [a[0] + ux * t0, a[1] + uz * t0], [a[0] + ux * t1, a[1] + uz * t1], nix, niz);
    }
    // fill the outside corner where two walled edges meet at a convex vertex
    for (let i = 0; i < n; i++) {
      const p = runs[(i + n - 1) % n], q = runs[i];
      if (!p.segs.length || !q.segs.length) continue;
      if (Math.abs(p.segs[p.segs.length - 1][1] - p.L) > 0.08 || q.segs[0][0] > 0.08) continue;
      if (p.ux * q.uz - p.uz * q.ux <= 0.01) continue;     // reflex vertex: walls already overlap
      const v = r.pts[i], T = r.T ?? r.style.T, y = ugFloorAt(r, v[0], v[1]), top = Math.max(Math.min(y + r.h, r.ceil), y + 0.05);
      const a = [v[0] - p.nix * T, v[1] - p.niz * T], bq = [v[0] - p.nix * T - q.nix * T, v[1] - p.niz * T - q.niz * T];
      let bx = p.nix + q.nix, bz = p.niz + q.niz; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
      B.ud = { fy: y, ax: 0, az: 0, nx: bx, nz: bz, k: 1 };
      const st = r.style, c4 = [v, a, bq, [v[0] - q.nix * T, v[1] - q.niz * T]], bot = y - 0.45;
      const P = c4.map((c): CoreVec3 => [c[0], top, c[1]]), Q = c4.map((c): CoreVec3 => [c[0], bot, c[1]]);
      quad(P[0], P[3], P[2], P[1], st.top, PAT.NOISE, { occ: 0 });
      for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; quad(Q[k2], Q[k], P[k], P[k2], st.out, st.pat, { occ: 0, uv: 0 }); }
      B.ud = UD0;
    }
  }
}
// floor surface following the region (flat or ramp), with a short skirt
function ugFloor(r: RegionUnderRegion) {
  const st = r.style, pts = r.pts;
  B.reset(); B.to(ugBatch(r.batch || r.zone || 'cave')); B.occ = 0;
  const tri = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
  const V = [], lift = r.lift || 0;
  for (const [i, j, k] of tri) {
    let A = pts[i], Bq = pts[j], Cq = pts[k];
    if ((Bq[0] - A[0]) * (Cq[1] - A[1]) - (Bq[1] - A[1]) * (Cq[0] - A[0]) > 0) [Bq, Cq] = [Cq, Bq];
    for (const p of [A, Bq, Cq]) V.push(p[0], ugFloorAt(r, p[0], p[1]) + lift, p[1]);
  }
  tris(V, r.floorC ?? st.floor, r.floorPat ?? st.floorPat, { uv: 0, occ: 0 });
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ya = ugFloorAt(r, a[0], a[1]) + lift, yb = ugFloorAt(r, b[0], b[1]) + lift;
    quad([b[0], yb, b[1]], [a[0], ya, a[1]], [a[0], ya - 0.4, a[1]], [b[0], yb - 0.4, b[1]], shade(st.floor, 0.6), 0, { occ: 0 });
  }
}
// steps for a ramp segment (world coords), walkable ramp registered by stairs()
function ugSteps(r: RegionUnderRegion) {
  const s = r.seg!, dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L = Math.hypot(dx, dz);
  const up = s.yb > s.ya, a = up ? s.a : s.b, y0 = Math.min(s.ya, s.yb), y1 = Math.max(s.ya, s.yb);
  const ry = Math.atan2(up ? dx : -dx, up ? dz : -dz);
  B.reset(); B.to(ugBatch(r.batch || r.zone || 'cave')); B.occ = 0;
  stairs((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, ry, s.w + 0.02, L, y0, y1, { open: 'none', c: r.stepC ?? 0x6e665c });
  void a;
}
function ugWalkables(r: RegionUnderRegion) {
  if (!r.walk) return;
  if (r.stairs) return;                       // stairs() registers its own ramp
  if (r.ramp && r.seg) { walkRampW(r.seg.a, r.seg.b, r.seg.w + 0.04, r.seg.ya, r.seg.yb, 'ug'); return; }
  walkPolyW(r.pts, r.y, null, 'ug');
}
function walkRampW(a: RegionPoint, b: RegionPoint, w: number, ya: number, yb: number, tag: string) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), s = -dx / L, c = dz / L;
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = w / 2, hz = L / 2;
  const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
  const o: CoreWalkSurface = { t: 1, cx, cz, hx, hz, c, s, y0: ya, y1: yb, tag, minx: cx - ex, maxx: cx + ex, minz: cz - ez, maxz: cz + ez };
  PHYS.walks.push(o); gridAdd(PHYS.wgrid, o);
  return o;
}
