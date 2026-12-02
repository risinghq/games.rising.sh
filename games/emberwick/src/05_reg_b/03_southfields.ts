
// ---- Southfields ----------------------------------------------------------------------------------------
function buildSouthfields() {
  B.reset(); B.to(OUT); B.occ = 1; B.ground = 0;
  // the gate over the road where the valley begins
  { const z = 158, x = polyAt(SOUTH_ROAD, z), y = terrainH(x, z);
    SITES.gate = { x, z };
    B.push(x, y, z, 0.08);
    for (const s of [-1, 1]) { cyl(s * 2.5, -0.3, 0, 0.16, 0.2, 4.3, 7, WOOD.dark, PAT.BARK); colCirc(s * 2.5, 0, 0.22, -0.5, 4); wallLantern(s * 2.5, 2.4, 0.14, 0, { int: 4, range: 7 }); }
    box(0, 3.75, 0, 5.6, 0.22, 0.24, WOOD.dark, PAT.BARK);
    box(0, 3.05, 0.1, 3.1, 0.62, 0.08, WOOD.mid, PAT.PLANK);
    for (const s of [-1, 1]) box(s * 0.9, 3.66, 0.1, 0.04, 0.12, 0.04, MET.iron);
    box(0, 3.12, 0.15, 2.7, 0.44, 0.02, 0x3a2a1a, PAT.NOISE);
    for (let i = 0; i < 9; i++) box(-1.05 + i * 0.26, 3.15, 0.17, 0.14, 0.34, 0.01, 0xe8c27a, 0, { em: -0.8 });   // carved letters, gilded
    B.pop();
    pumpkin(x + 3.4, 0, z + 0.8, 0.26); pumpkin(x + 3.0, 0, z + 1.4, 0.18); hayBale(x - 3.6, z + 0.6, 0.4);
  }
  // the crossroads: a signpost and the shrine of the travellers' flame
  { const cx = 6, cz = 136;
    signpost(cx + 3.2, cz - 3.4, 0.4, [0, PI / 2, PI, -PI / 2 + 0.3]);
    B.push(12.5, terrainH(12.5, 132), 132, -0.3);
    box(0, 0, 0, 1.9, 0.3, 1.5, 0x8a857c, PAT.STONE);
    box(0, 0.3, -0.35, 1.4, 1.6, 0.5, 0x9a948a, PAT.STONE);
    gable(0, 1.9, -0.25, 0.9, 0.6, 1.5, 0x6a5a4a, PAT.SLATE, { ry: PI / 2 });
    box(0, 0.3, 0.2, 0.5, 0.5, 0.4, 0x7a746c, PAT.STONE);
    for (let i = 0; i < 3; i++) { cyl(-0.3 + i * 0.3, 0.3, 0.45, 0.05, 0.06, 0.02, 8, MET.brass, PAT.METAL); cyl(-0.3 + i * 0.3, 0.32, 0.45, 0.025, 0.028, 0.12 + i * 0.05, 6, 0xf1e4c0); }
    { const p = B.wp(0, 0.55, 0.45); kfire('shrine', 'candle', p.x, p.y, p.z, { s: 0.45, lit: false, int: 3, range: 6, label: 'the travellers\u2019 shrine' }); }
    B.pop();
    colBox(12.5 - 0.0, 132, 2, 1.6, terrainH(12.5, 132) - 0.5, terrainH(12.5, 132) + 2.3);
    SITES.cross = { x: cx, z: cz };
  }
  wayfirePillar('wf_cross', 9.8, 130.6, 'Crossroads');
  // hedgerows along the south road, broken at the gates
  for (let z = 46; z < 132; z += 2.6) {
    const rx = polyAt(SOUTH_ROAD, z);
    for (const sd of [-1, 1]) {
      const x = rx + sd * rnd(4.0, 4.8);
      if ((z > 88 && z < 98 && sd > 0) || (z > 100 && z < 110 && sd < 0) || (z > 126 && z < 140)) continue;
      if (R() < 0.12) continue;
      if (R() < 0.08) plant(pick(['oak', 'maple']), x + sd * 1.2, z, rnd(0.9, 1.2)); else plant('hedge', x, z, rnd(0.8, 1.1), { ry: rnd(-0.3, 0.3) + PI / 2 });
    }
  }
  // the Long Field: stubble in rows, stooks, a dry-stone wall, the last sheaf standing alone
  const F = REG.field, fx0 = F.x - 15, fx1 = F.x + 15, fz0 = F.z - 12, fz1 = F.z + 12;
  stoneWall([[fx1, fz0 + 7], [fx1, fz0], [fx0, fz0], [fx0, fz1], [fx1, fz1], [fx1, fz0 + 11]]);
  B.reset(); B.to(OUT); B.occ = 0;
  for (const s of [-1, 1]) { const x = fx1 + 0.1, z = fz0 + 9 + s * 2, y = terrainH(x, z); box(x, y - 0.2, z, 0.3, 1.25, 0.3, 0x8a847a, PAT.STONE); }   // gateposts
  const BF = { x: F.x + 6.5, z: F.z };   // the Kindling bonfire, built and waiting
  for (let z = fz0 + 1.2; z < fz1 - 0.8; z += 1.1) for (let x = fx0 + 1.0; x < fx1 - 0.8; x += 0.95) {
    if (Math.hypot(x - F.x, z - F.z) < 1.8 || Math.hypot(x - BF.x, z - BF.z) < 2.6) continue;
    plant('stubble', x + rnd(-0.12, 0.12), z + rnd(-0.08, 0.08), rnd(0.9, 1.15), { col: false, dy: 0 });
  }
  B.reset(); B.to(OUT); B.occ = 1;
  for (let z = fz0 + 3; z < fz1 - 2; z += 4.2) for (let x = fx0 + 2.5; x < fx1 - 2; x += 3.8) {
    if (Math.hypot(x - F.x, z - F.z) < 10.5) continue;
    if (R() < 0.18) continue;
    stook(x + rnd(-0.6, 0.6), z + rnd(-0.5, 0.5), rnd(0.9, 1.1));
  }
  { const y = terrainH(BF.x, BF.z);
    B.push(BF.x, y, BF.z, 0.2);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; B.push(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, -a); cyl(0, 0, 0, 0.09, 0.12, 2.7, 6, vary(WOOD.dark, 0.12), PAT.BARK, { rz: 0.42 }); B.pop(); }
    for (let i = 0; i < 10; i++) { const a = rnd(0, TAU); box(Math.cos(a) * 0.6, 0.15, Math.sin(a) * 0.6, 1.2, 0.14, 0.14, vary(WOOD.mid, 0.1), PAT.BARK, { ry: rnd(0, 3) }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; sph(Math.cos(a) * 1.9, 0.04, Math.sin(a) * 1.9, 0.22, vary(0x8a857c, 0.1), PAT.STONE, { det: 0, sy: 0.6 }); }
    B.pop();
    addCircW(BF.x, BF.z, 1.25, y - 0.5, y + 2.4);
    NO_GRASS.push({ x: BF.x, z: BF.z, r: 2.4 });
    SITES.bonfire = kfire('bonfire', 'hearth', BF.x, y + 0.6, BF.z, { s: 2.2, lit: false, int: 20, range: 16, label: 'the Kindling bonfire', locked: 'midnight' });
  }
  { // the Last Sheaf: tied with red ribbon, never cut, faintly gilded by the low sun
    const x = F.x, z = F.z, y = terrainH(x, z);
    SITES.sheaf = { x, z, y };
    B.push(x, y - 0.05, z, 0.3);
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), r = rnd(0, 0.16); cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.012, 0.02, rnd(1.15, 1.45), 4, vary(0xe2c060, 0.08), 0, { rx: Math.sin(a) * r * 0.5, rz: -Math.cos(a) * r * 0.5, em: -0.25, sway: 0.25, swayH: 1 }); }
    for (let i = 0; i < 14; i++) { const a = rnd(0, TAU); cyl(Math.cos(a) * 0.12, 1.28, Math.sin(a) * 0.12, 0.03, 0.03, 0.22, 4, 0xe8c870, PAT.STRAW, { rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5, em: -0.3, sway: 0.4 }); }
    torus(0, 0.72, 0, 0.13, 0.025, 4, 12, 0xb8282a, 0, { rx: PI / 2 });
    box(0.1, 0.45, 0.12, 0.05, 0.3, 0.01, 0xb8282a, 0, { rz: 0.2 }); box(-0.06, 0.45, 0.13, 0.05, 0.28, 0.01, 0xb8282a, 0, { rz: -0.25 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; sph(Math.cos(a) * 1.3, 0.04, Math.sin(a) * 1.3, 0.16, vary(0x9a948a, 0.1), PAT.STONE, { det: 0, sy: 0.6 }); }
    B.pop();
    addCircW(x, z, 0.3, y - 0.5, y + 1.5);
    SPARKLES.push({ p: new V3(x, y + 1.1, z), r: 0.5, c: col(0xffe08a), rate: 1.2 });
    NO_GRASS.push({ x, z, r: 1.8 });
  }
  scarecrow(F.x - 9, F.z + 6, 0.7); scarecrow(F.x + 8, F.z - 7, -0.4);
  // Wil's farmyard: pumpkin patch, haystacks, a well and a cart
  B.reset(); B.to(OUT); B.occ = 1;
  for (let i = 0; i < 34; i++) { const x = 23 + (i % 7) * 1.7 + rnd(-0.3, 0.3), z = 108 + Math.floor(i / 7) * 1.7 + rnd(-0.3, 0.3); if (R() < 0.2) continue; pumpkin(x, 0, z, rnd(0.18, 0.36), pick([0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a])); }
  for (let i = 0; i < 24; i++) { const x = 23 + rnd(0, 11), z = 108 + rnd(0, 7.5); box(x, terrainH(x, z), z, rnd(0.5, 1.0), 0.04, 0.1, 0x4a6a2a, PAT.LEAF, { ry: rnd(0, 3), occ: 0 }); }
  fence([[21.5, 106.5], [21.5, 117], [35.5, 117], [35.5, 106.5], [29, 106.5]], { ground: true });
  NO_GRASS.push({ x: 28.5, z: 111.5, r: 6.5 });
  scarecrow(33.5, 115.5, 2.4);
  hayBale(37.5, 95.5, 0.3); hayBale(38.4, 95.0, 1.4); hayBale(37.9, 95.3, 0.8, 0.5);
  well(23.5, 101.5);
  cart(48.5, 95.0, 2.6);
  fence([[39, 92], [50, 92], [50, 109], [39, 109]], { ground: true, c: 0x7a5a3a });
  // orchard of the east bank, beehives in the long grass, the cider shed
  B.reset(); B.to(OUT); B.occ = 1;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const x = 58 + c * 5.2 + (r % 2) * 2.4, z = 50 + r * 5.6; if (riverDist(x, z) < 9) continue; plant('apple', x + rnd(-0.4, 0.4), z + rnd(-0.4, 0.4), rnd(0.9, 1.15)); }
  for (let i = 0; i < 5; i++) { const x = 84 + i * 1.6, z = 56 + (i % 2) * 1.2, y = terrainH(x, z); B.push(x, y, z, rnd(-0.2, 0.2)); box(0, 0, 0, 0.5, 0.25, 0.5, WOOD.dark); box(0, 0.25, 0, 0.56, 0.62, 0.56, 0xe8d8b8, PAT.STRAW); box(0, 0.87, 0, 0.66, 0.08, 0.66, 0x7a5a3a, PAT.PLANK); B.pop(); addCircW(x, z, 0.35, y - 0.3, y + 1); }
  { const x = 80, z = 46, y = terrainH(x, z); B.push(x, y, z, 0.6);
    for (const [sx, sz] of [[-1.5, -1], [1.5, -1], [-1.5, 1], [1.5, 1]]) box(sx, 0, sz, 0.18, 2.4, 0.18, WOOD.dark, PAT.BARK);
    box(0, 2.3, 0, 3.6, 0.1, 2.6, 0x6a5a3a, PAT.PLANK, { rx: 0.12 }); box(0, 0, -1.2, 3.2, 1.2, 0.08, WOOD.mid, PAT.PLANK);
    barrel(-0.9, -0.4); barrel(0.0, -0.5, { h: 0.7, r: 0.26 }); barrel(1.0, 0.4, { lying: true });
    B.push(0.6, 0, -0.4, 0); cyl(0, 0, 0, 0.5, 0.55, 0.8, 10, WOOD.mid, PAT.BARK); box(0, 0.8, 0, 0.12, 0.9, 0.12, WOOD.dark); box(0, 1.6, 0, 1.0, 0.1, 0.1, WOOD.dark); B.pop();
    B.pop(); addColW(x, z, 1.8, 1.3, Math.cos(-0.6), Math.sin(-0.6), y - 0.5, y + 2.4); SITES.ciderShed = { x, z }; }
  // the east road's bridge over the river
  { const z0 = 135.6, xa = 56.2, xb = 75.5, yd = 1.15;
    B.reset(); B.to(OUT); B.occ = 0;
    const ya = terrainH(xa, z0), yb = terrainH(xb, z0), x0d = 60, x1d = 71.5;
    const topAt = (x: number) => x < x0d ? lerp(ya, yd, (x - xa) / (x0d - xa)) : x > x1d ? lerp(yd, yb, (x - x1d) / (xb - x1d)) : yd;
    for (let x = xa; x < xb; x += 0.32) { const y = topAt(x + 0.16); box(x + 0.16, y - 0.12, z0, 0.3, 0.12, 2.8, vary(WOOD.mid, 0.08), PAT.PLANK, { uv: 0 }); }
    for (let x = xa + 1; x < xb; x += 2.4) for (const sd of [-1, 1]) { const y = topAt(x); cyl(x, -1.8, z0 + sd * 1.45, 0.11, 0.12, y + 2.8, 6, WOOD.dark, PAT.BARK); }
    for (const sd of [-1, 1]) for (let x = xa; x < xb - 0.1; x += 1.0) { const y0 = topAt(x), y1 = topAt(x + 1.0); box(x + 0.5, (y0 + y1) / 2 + 0.85, z0 + sd * 1.45, 1.02, 0.07, 0.07, WOOD.dark, PAT.PLANK, { rz: Math.atan2(y1 - y0, 1) }); }
    walkRamp((xa + x0d) / 2, z0, 2.6, x0d - xa, ya, yd, PI / 2); walkRect((x0d + x1d) / 2, z0, x1d - x0d, 2.6, yd); walkRamp((x1d + xb) / 2, z0, 2.6, xb - x1d, yb, yd, -PI / 2);
    for (const sd of [-1, 1]) addColW((xa + xb) / 2, z0 + sd * 1.5, (xb - xa) / 2, 0.12, 1, 0, -2, 3);
  }
  // scattered country: oaks in the field corners, gorse on the southern slopes
  for (let i = 0; i < 1800; i++) {
    const x = rnd(-80, 120), z = rnd(48, 172);
    if (!inWorld(x, z) || !farOk(x, z, 2.5)) continue;
    if (longFieldK(x, z) > 0 || wFen(x, z) > 0.3 || Math.abs(x - polyAt(SOUTH_ROAD, z)) < 7) continue;
    if (x > 18 && x < 52 && z > 86 && z < 120) continue;
    if (x > 54 && x < 92 && z > 42 && z < 82) continue;
    const n = fbm2(x * 0.03 + 3, z * 0.03 - 8);
    if (n < 0.52 && R() < 0.85) continue;
    const k = R(), rw = Math.hypot(x - WORLD.cx, z - WORLD.cz);
    if (rw > 140 || n > 0.66) plant(k < 0.5 ? 'oak' : k < 0.75 ? 'maple' : 'pine', x, z, rnd(0.9, 1.35));
    else if (k < 0.35) plant('gorse', x, z, rnd(0.8, 1.2), { col: false });
    else if (k < 0.6) plant('bush', x, z, rnd(0.8, 1.2), { col: false });
    else plant(k < 0.8 ? 'oak' : 'birch', x, z, rnd(0.9, 1.25));
  }
  B.ground = -1;
}
// keep trees off roads, out of the river, away from buildings and the set pieces
const FAR_KEEP: RegionKeep[] = [];    // {x, z, r}
function nearPath(x: number, z: number, r: number) {
  for (const p of PATHS) {
    if (x < p.minx - r || x > p.maxx + r || z < p.minz - r || z > p.maxz + r) continue;
    for (let i = 0; i < p.pts.length - 1; i++) if (segDist(x, z, p.pts[i], p.pts[i + 1]) < p.w / 2 + r) return true;
  }
  return false;
}
function farOk(x: number, z: number, r = 2) {
  if (nearPath(x, z, r + 0.4) || riverDist(x, z) < 8 || terrainH(x, z) < WATER_Y + 0.15) return false;
  if (mountainH(x, z) > 0.8 || slopeAt(x, z) > 0.6) return false;
  if (inBuilding(x, z)) return false;
  for (const k of FAR_KEEP) if (Math.abs(x - k.x) < k.r + r && Math.abs(z - k.z) < k.r + r && Math.hypot(x - k.x, z - k.z) < k.r + r) return false;
  for (const b of BUILDINGS) { const c = b.localY(0, 0, 0); if (Math.hypot(x - c.x, z - c.z) < (b.s.R !== undefined ? b.s.R + 4 : Math.hypot(b.s.w, b.s.d) / 2 + 3)) return false; }
  return Math.hypot(x, z) > 52;
}
