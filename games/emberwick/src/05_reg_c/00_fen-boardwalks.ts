// ============================================================================
//  The Wisp Fen, the Barrow Downs and the Gloamwood
// ============================================================================

// ---- boardwalks over the fen -----------------------------------------------------------------------------
interface RegionBoardwalkOpts { gaps?: RegionPoint[] }
function boardwalk(pts: RegionPoint[], w = 1.6, o: RegionBoardwalkOpts = {}) {
  const S: RegionPoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 1.8));
    for (let k = 0; k < n; k++) S.push([lerp(x0, x1, k / n), lerp(z0, z1, k / n)]);
  }
  S.push(pts[pts.length - 1]);
  const ys = S.map(([x, z]) => Math.max(terrainH(x, z) + 0.14, WATER_Y + 0.4));
  for (let it = 0; it < 3; it++) for (let i = 1; i < ys.length - 1; i++) ys[i] = Math.max(ys[i], (ys[i - 1] + ys[i + 1]) / 2);
  B.reset(); B.to(OUT); B.occ = 0;
  const gaps = o.gaps || [];
  for (let i = 0; i < S.length - 1; i++) {
    if (gaps.some(([a, b]: RegionPoint) => i >= a && i < b)) continue;
    const [x0, z0] = S[i], [x1, z1] = S[i + 1], y0 = ys[i], y1 = ys[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L, a = Math.atan2(-uz, ux), tilt = Math.atan2(y1 - y0, L);
    const n = Math.max(1, Math.round(L / 0.3));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = lerp(y0, y1, t);
      if (R() < 0.04) continue;   // a missing plank here and there
      box(x, y - 0.07, z, 0.26, 0.07, w * rnd(0.94, 1.04), vary(0x7a6248, 0.12), PAT.PLANK, { ry: a + rnd(-0.03, 0.03), rx: 0, rz: tilt });
    }
    for (const sd of [-1, 1]) {
      const px = -uz * sd * (w / 2 - 0.1), pz = ux * sd * (w / 2 - 0.1);
      box((x0 + x1) / 2 + px, (y0 + y1) / 2 - 0.16, (z0 + z1) / 2 + pz, L + 0.04, 0.09, 0.1, 0x4a3a2a, PAT.PLANK, { ry: a, rz: tilt });
      if (terrainH(x0, z0) < y0 - 0.35) cyl(x0 + px, terrainH(x0, z0) - 0.3, z0 + pz, 0.07, 0.08, y0 - terrainH(x0, z0) + 0.2, 5, 0x3e3226, PAT.BARK);
    }
    walkRampW([x0, z0], [x1, z1], w + 0.05, y0, y1, 'walk');
  }
  return { S, ys };
}
// stepping stones over whatever open water lies between a and b: close enough that every step lands on stone,
// with a walkable strip under the line so nobody slips between them
function wispStones(id: string, a: RegionPoint, b: RegionPoint) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (d: number): RegionPoint => [a[0] + ux * d, a[1] + uz * d];
  let w0 = -1, w1 = -1;
  for (let d = 0; d <= L; d += 0.1) { const [x, z] = P(d); if (terrainH(x, z) < WATER_Y - 0.12) { if (w0 < 0) w0 = d; w1 = d; } }
  if (w0 < 0) return;
  const k = Math.max(1, Math.ceil((w1 - w0) / 1.05)), pts: RegionPoint[] = [];
  for (let i = 0; i <= k; i++) { const [x, z] = P(w0 + (w1 - w0) * i / k), j = i % 2 ? 0.13 : -0.13; pts.push([x - uz * j, z + ux * j]); }   // a gentle zigzag
  const [x0, z0] = P(Math.max(0, w0 - 0.7)), [x1, z1] = P(Math.min(L, w1 + 0.7)), hw = 0.42;
  STONESETS.push({ id, pts, y: 0.08, strip: [[x0 - uz * hw, z0 + ux * hw], [x1 - uz * hw, z1 + ux * hw], [x1 + uz * hw, z1 - ux * hw], [x0 + uz * hw, z0 - ux * hw]] });
}
function lilyPads(cx: number, cz: number, r: number, n: number) {
  B.reset(); B.to(OUT); B.occ = 0;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), d = Math.sqrt(R()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (terrainH(x, z) > WATER_Y - 0.1) continue;
    cyl(x, WATER_Y + 0.015, z, 0.32, 0.32, 0.015, 9, vary(0x4a7a3a, 0.12), 0, { occ: 0 });
    if (R() < 0.25) sph(x + 0.08, WATER_Y + 0.07, z, 0.07, pick([0xf0d8e8, 0xf4f0e8, 0xf2d070]), 0, { det: 0, occ: 0 });
  }
}
