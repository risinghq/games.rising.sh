// ---- underground props ------------------------------------------------------------------
// run fn with emitters tagged for a zone and geometry going into that zone's batch
function ugIn(zone: string, fn: () => void) {
  const pz = CTX.zone, pu = CTX.ug, pt = B.tgt;
  CTX.zone = zone; CTX.ug = true; B.to(ugBatch(zone));
  try { fn(); } finally { CTX.zone = pz; CTX.ug = pu; B.tgt = pt; }
}
interface RegionTorchOpts { int?: number; range?: number; color?: GeomColor }
function torchSconce(x: number, y: number, z: number, ry: number, o: RegionTorchOpts = {}) {
  B.push(x, y, z, ry);
  box(0, -0.25, 0.04, 0.1, 0.5, 0.08, MET.iron, PAT.METAL);
  B.push(0, 0.1, 0.16, 0, 0.45);
  cyl(0, -0.25, 0, 0.035, 0.045, 0.5, 6, WOOD.dark, PAT.BARK);
  cyl(0, 0.2, 0, 0.07, 0.05, 0.1, 6, MET.iron, PAT.METAL);
  B.pop();
  fire(0, 0.38, 0.3, 0.42, { int: o.int ?? 4.5, range: o.range ?? 7.5, color: o.color ?? 0xff8a3a });
  B.pop();
}
function postLantern(x: number, z: number, ry: number, h = 2.3) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.22, h, 0.22, WOOD.dark, PAT.BARK, { occ: 1 });
  box(0, h - 0.12, 0.25, 0.08, 0.08, 0.5, WOOD.dark, PAT.PLANK);
  B.pop();
  B.push(x, 0, z, ry);
  const e = lanternHang(0, h - 0.62, 0.45, { night: 0, int: 4.5, range: 8, chain: 0.25 });
  B.pop();
  return e;
}
interface RegionWineRackOpts { empty?: number }
function wineRack(x: number, z: number, ry: number, w = 1.8, h = 2.0, o: RegionWineRackOpts = {}) {
  B.push(x, 0, z, ry);
  const _occ = B.occ; B.occ = 1;
  const nx = Math.max(2, Math.round(w / 0.3)), ny = Math.max(2, Math.round(h / 0.3)), cw = w / nx, ch = h / ny;
  box(0, 0, -0.18, w, h, 0.04, shade(WOOD.dark, 0.8), PAT.PLANK);
  for (let i = 0; i <= nx; i++) box(-w / 2 + i * cw, 0, 0, 0.04, h, 0.36, WOOD.mid, PAT.PLANK);
  for (let j = 0; j <= ny; j++) box(0, j * ch - 0.02, 0, w, 0.04, 0.36, WOOD.mid, PAT.PLANK);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (R() < (o.empty ?? 0.18)) continue;
    const bc = pick([0x1f3a24, 0x3a1218, 0x2a2a14, 0x4a2410]);
    for (const k of [-1, 1]) cyl(-w / 2 + (i + 0.5) * cw + k * 0.06, j * ch + 0.07, 0.12, 0.045, 0.045, 0.28, 7, bc, PAT.METAL, { rx: PI / 2 + 0.02 });
  }
  B.occ = _occ;
  colBox(0, 0, w, 0.4, 0, h);
  B.pop();
}
function barrelRack(x: number, z: number, ry: number, n = 3, tiers = 2) {
  B.push(x, gy(x, z), z, ry);
  const _occ = B.occ; B.occ = 1;
  const len = n * 0.78;
  for (let t = 0; t < tiers; t++) {
    const y = t * 0.72;
    for (const s of [-1, 1]) box(0, y, s * 0.32, len + 0.1, 0.1, 0.1, WOOD.dark, PAT.PLANK);
    for (let i = 0; i < n; i++) {
      const px = -len / 2 + (i + 0.5) * 0.78;
      B.push(px, y + 0.1 + 0.33, -0.45, 0, PI / 2);
      lathe(0, 0, 0, [[0.001, 0], [0.27, 0], [0.33, 0.22], [0.35, 0.45], [0.33, 0.68], [0.27, 0.9], [0.001, 0.9]], 12, vary(WOOD.mid, 0.08), PAT.BARK, { uvs: 0.5 });
      for (const tt of [0.12, 0.78]) cyl(0, tt, 0, 0.33, 0.33, 0.04, 12, MET.iron, PAT.METAL);
      B.pop();
      box(px, y + 0.38, 0.47, 0.05, 0.08, 0.06, MET.brass, PAT.METAL);
    }
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) box(e * (len / 2 + 0.02), 0, s * 0.32, 0.1, tiers * 0.72 + 0.1, 0.1, WOOD.dark, PAT.PLANK);
  B.occ = _occ;
  colBox(0, 0, len + 0.2, 1.0, 0, tiers * 0.72 + 0.6);
  B.pop();
}
function hangingMeat(x: number, y: number, z: number, n = 3, ry = 0) {
  B.push(x, y, z, ry);
  box(0, 0, 0, n * 0.4 + 0.3, 0.08, 0.08, WOOD.dark, PAT.PLANK);
  for (let i = 0; i < n; i++) {
    const px = -n * 0.2 + 0.2 + i * 0.4;
    box(px, -0.25, 0, 0.012, 0.25, 0.012, 0x8a7a5a);
    if (i % 2) lathe(px, -0.85, 0, [[0.001, 0], [0.08, 0.05], [0.14, 0.3], [0.1, 0.55], [0.04, 0.62], [0.001, 0.62]], 8, 0x8a3a2a, PAT.NOISE);
    else for (let k = 0; k < 4; k++) cyl(px + (k - 1.5) * 0.04, -0.7 + k * 0.03, 0, 0.025, 0.025, 0.42, 5, 0x7a3a22, PAT.NOISE, { rz: (k - 1.5) * 0.08 });
  }
  B.pop();
}
function cobweb(x: number, y: number, z: number, ry: number, s = 0.8) {
  B.push(x, y, z, ry);
  for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i / 5) * (PI / 2); box(Math.cos(a) * s / 2, Math.sin(a) * s / 2, 0, s, 0.008, 0.008, 0xd8d8d0, 0, { rz: a, occ: 0 }); }
  for (let k = 1; k <= 3; k++) { const r = (k / 3) * s; for (let i = 0; i < 5; i++) { const a0 = -PI / 2 + (i / 5) * (PI / 2), a1 = -PI / 2 + ((i + 1) / 5) * (PI / 2); const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r, x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r; box((x0 + x1) / 2, (y0 + y1) / 2 - 0.004, 0, Math.hypot(x1 - x0, y1 - y0), 0.008, 0.008, 0xd8d8d0, 0, { rz: Math.atan2(y1 - y0, x1 - x0), occ: 0 }); } }
  B.pop();
}
function rubble(x: number, z: number, n = 8, s = 1, c = 0x6e6860) {
  for (let i = 0; i < n; i++) { const r = rnd(0.1, 0.32) * s; sph(x + rnd(-0.8, 0.8) * s, gy(x, z) + r * 0.3, z + rnd(-0.8, 0.8) * s, r, vary(c, 0.12), PAT.STONE, { det: 0, jit: 0.3, sy: 0.7, ry: rnd(0, 3), occ: 0 }); }
}
interface RegionBoulderOpts { y?: number; sy?: number; sx?: number; occ?: number; col?: boolean }
function boulder(x: number, z: number, s: number, c = 0x77706a, o: RegionBoulderOpts = {}) {
  const y = (o.y ?? gy(x, z)) - s * 0.2;
  sph(x, y, z, s, vary(c, 0.1), PAT.ROCK, { det: 1, jit: 0.3, sy: o.sy ?? 0.75, sx: o.sx ?? rnd(0.9, 1.3), ry: rnd(0, TAU), occ: o.occ ?? 1 });
  if (o.col !== false) colCirc(x, z, s * 0.85, y - 0.5, y + s * 1.4);
}
function stalagmite(x: number, z: number, h: number, c = 0x8a8278) {
  const y = gy(x, z), r = h * rnd(0.18, 0.26);
  lathe(x, y - 0.05, z, [[0.001, 0], [r, 0], [r * 0.8, h * 0.25], [r * 0.5, h * 0.6], [r * 0.18, h * 0.9], [0.001, h]], 7, vary(c, 0.1), PAT.ROCK, { ry: rnd(0, TAU), occ: h > 1.2 ? 1 : 0 });
  if (h > 0.5) colCirc(x, z, r * 0.9, y - 0.3, y + h);
}
interface RegionCrystalClusterOpts { y?: number; light?: boolean; int?: number; range?: number }
function crystalCluster(x: number, z: number, s: number, c: number, o: RegionCrystalClusterOpts = {}) {
  const y = (o.y ?? gy(x, z));
  B.push(x, y, z, rnd(0, TAU));
  for (let i = 0; i < 6; i++) cyl(rnd(-0.25, 0.25) * s, -0.05, rnd(-0.2, 0.2) * s, 0, rnd(0.06, 0.12) * s, rnd(0.4, 1.0) * s, 5, c, 0, { em: 1.7, rx: rnd(-0.45, 0.45), rz: rnd(-0.45, 0.45), occ: 0 });
  sph(0, -0.05, 0, 0.3 * s, 0x5a5560, PAT.STONE, { det: 0, sy: 0.4, occ: 0 });
  B.pop();
  if (o.light !== false) light(x, y + 0.6 * s, z, { color: c, int: o.int ?? 3, range: o.range ?? 6, flick: 0.04, glow: 0.7 * s, prio: 1 });
  SPARKLES.push({ p: B.wp(x, y + 0.4 * s, z), r: 0.5 * s, c: col(c).clone().lerp(col(0xffffff), 0.4), rate: 1.6, ug: CTX.ug });
  colCirc(x, z, 0.35 * s, y - 0.3, y + s);
}
interface RegionMushroomOpts { light?: boolean; int?: number; range?: number }
function mushrooms(x: number, z: number, n: number, c = 0x5af0d0, o: RegionMushroomOpts = {}) {
  const y0 = gy(x, z);
  for (let i = 0; i < n; i++) {
    const px = x + rnd(-0.7, 0.7), pz = z + rnd(-0.7, 0.7), h = rnd(0.12, 0.45), r = h * rnd(0.45, 0.7);
    cyl(px, y0 - 0.02, pz, r * 0.22, r * 0.3, h, 6, 0xd8d0c0, 0, { occ: 0 });
    lathe(px, y0 + h - 0.02, pz, [[0.001, 0], [r, 0.02], [r * 0.85, r * 0.45], [r * 0.4, r * 0.75], [0.001, r * 0.8]], 9, c, 0, { em: 1.2, occ: 0 });
  }
  if (o.light !== false) light(x, y0 + 0.5, z, { color: c, int: o.int ?? 2.2, range: o.range ?? 5, flick: 0.03, glow: 0.45, prio: 0 });
}
function skull(x: number, y: number, z: number, ry = 0, s = 1, c = 0xe8e0c8) {
  B.push(x, y, z, ry);
  ball(0, 0.11 * s, 0, 0.1 * s, c, 0, { sy: 0.9, ws: 8, hs: 6 });
  box(0, 0.0, 0.04 * s, 0.11 * s, 0.05 * s, 0.09 * s, c, 0);
  for (const k of [-1, 1]) ball(k * 0.035 * s, 0.11 * s, 0.085 * s, 0.025 * s, 0x1a1410, 0, { ws: 5, hs: 4 });
  B.pop();
}
function bones(x: number, z: number, n = 6, s = 1) {
  const y = gy(x, z);
  for (let i = 0; i < n; i++) {
    const px = x + rnd(-0.7, 0.7) * s, pz = z + rnd(-0.7, 0.7) * s, L = rnd(0.25, 0.6) * s, a = rnd(0, TAU);
    B.push(px, y + 0.04, pz, a);
    cyl(-L / 2, 0, 0, 0.025, 0.025, L, 5, 0xe0d8c0, 0, { rz: -PI / 2, occ: 0 });
    for (const e of [-1, 1]) ball(e * L / 2, 0.01, 0, 0.045, 0xe8e0c8, 0, { ws: 5, hs: 4, occ: 0 });
    B.pop();
  }
  if (R() < 0.7) skull(x + rnd(-0.4, 0.4), y, z + rnd(-0.4, 0.4), rnd(-1, 1), s * rnd(0.9, 1.6));
}
function coinPile(x: number, z: number, r: number) {
  const y = gy(x, z);
  lathe(x, y - 0.02, z, [[0.001, 0], [r, 0], [r * 0.75, r * 0.22], [r * 0.35, r * 0.4], [0.001, r * 0.45]], 14, MET.gold, PAT.METAL, { smooth: true, em: 0.25, occ: 0 });
  for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), d = rnd(0, r * 1.5); cyl(x + Math.cos(a) * d, y + Math.max(0, (r - d) * 0.4) + 0.005, z + Math.sin(a) * d, 0.04, 0.04, 0.012, 7, MET.gold, PAT.METAL, { rx: rnd(-0.3, 0.3), rz: rnd(-0.3, 0.3), occ: 0 }); }
  for (let i = 0; i < 5; i++) { const a = rnd(0, TAU), d = rnd(0, r * 0.6); sph(x + Math.cos(a) * d, y + r * 0.3, z + Math.sin(a) * d, 0.05, pick([0xd8203a, 0x2a8ad8, 0x3ad86a, 0xb04ad8]), 0, { det: 0, em: 1.4, occ: 0 }); }
  // a goblet and a dented crown
  B.push(x + r * 0.5, y + r * 0.15, z - r * 0.3, 0.4, 0.25);
  lathe(0, 0, 0, [[0.001, 0], [0.07, 0], [0.02, 0.03], [0.015, 0.12], [0.06, 0.16], [0.07, 0.26], [0.001, 0.22]], 9, MET.gold, PAT.METAL, { occ: 0 });
  B.pop();
  B.push(x - r * 0.3, y + r * 0.38, z + r * 0.1, 0.3, 0.3);
  cyl(0, 0, 0, 0.13, 0.13, 0.08, 10, MET.gold, PAT.METAL, { open: true, occ: 0 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; cyl(Math.cos(a) * 0.13, 0.08, Math.sin(a) * 0.13, 0, 0.03, 0.08, 4, MET.gold, PAT.METAL, { occ: 0 }); }
  B.pop();
  SPARKLES.push({ p: B.wp(x, y + r * 0.4, z), r: r * 0.9, c: col(0xffe08a), rate: 2.5, ug: CTX.ug });
}
function timberFrame(a: RegionPoint, b: RegionPoint, nix: number, niz: number, ya: number, yb: number, h: number, every = 3.0) {
  // shoring posts against a tunnel wall; they're cut away with the wall they lean on
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / every);
  if (n < 1) return;
  for (let i = 1; i <= n; i++) {
    const t = (i - 0.5) / n, x = lerp(a[0], b[0], t) + nix * 0.12, z = lerp(a[1], b[1], t) + niz * 0.12, y = lerp(ya, yb, t);
    B.ud = { fy: y, ax: 0, az: 0, nx: nix, nz: niz, k: 1 };
    box(x, y - 0.1, z, 0.22, h + 0.1, 0.22, WOOD.dark, PAT.BARK, { ry: Math.atan2(nix, niz), occ: 0 });
    box(x - nix * 0.05, y + h - 0.24, z - niz * 0.05, 0.36, 0.2, 0.36, shade(WOOD.dark, 0.85), PAT.PLANK, { ry: Math.atan2(nix, niz), occ: 0 });
    B.ud = UD0;
  }
}
function cage(x: number, z: number, r = 0.75, h = 1.9) {
  const y = gy(x, z);
  B.push(x, y, z, 0);
  cyl(0, 0, 0, r + 0.08, r + 0.12, 0.12, 14, MET.iron, PAT.METAL, { occ: 0 });
  cyl(0, h, 0, r + 0.06, r + 0.06, 0.1, 14, MET.iron, PAT.METAL, { occ: 0 });
  cyl(0, h + 0.1, 0, 0.1, r * 0.7, 0.3, 10, MET.iron, PAT.METAL, { occ: 0 });
  box(0, h + 0.4, 0, 0.04, 0.6, 0.04, MET.iron, 0);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; cyl(Math.cos(a) * r, 0.1, Math.sin(a) * r, 0.022, 0.022, h - 0.05, 4, MET.iron, PAT.METAL, { occ: 0 }); }
  B.pop();
  colCirc(x, z, r + 0.1, y - 0.3, y + h);
}
function magicCircle(x: number, z: number, r: number, c = 0x9a7aff) {
  const y = gy(x, z) + 0.012;
  B.push(x, y, z, 0);
  for (const rr of [r, r * 0.84]) torus(0, 0, 0, rr, 0.03, 4, 48, c, 0, { rx: PI / 2, em: 2.2, occ: 0 });
  for (let i = 0; i < 5; i++) {   // pentagram
    const a0 = (i / 5) * TAU - PI / 2, a1 = ((i + 2) / 5) * TAU - PI / 2, rr = r * 0.82;
    const x0 = Math.cos(a0) * rr, z0 = Math.sin(a0) * rr, x1 = Math.cos(a1) * rr, z1 = Math.sin(a1) * rr;
    box((x0 + x1) / 2, -0.004, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), 0.012, 0.045, c, 0, { ry: -Math.atan2(z1 - z0, x1 - x0), em: 2.0, occ: 0 });
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; box(Math.cos(a) * r * 0.92, -0.004, Math.sin(a) * r * 0.92, 0.1, 0.012, 0.06 + (i % 3) * 0.03, c, 0, { ry: -a, em: 2.0, occ: 0 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - PI / 2; candle(Math.cos(a) * r * 1.12, 0, Math.sin(a) * r * 1.12, { h: 0.22 }); }
  B.pop();
}
function runeStone(x: number, z: number, ry: number, c = 0x8ab0ff) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.55, 1.3, 0.3, 0x5a5c68, PAT.STONE, { occ: 0 });
  box(0, 0.55, 0.155, 0.22, 0.42, 0.01, c, 0, { em: 1.8, occ: 0 });
  B.pop();
}
