function buildOutdoors() {
  B.reset(); B.to(OUT); B.occ = 1; B.ground = 0;
  // ---- plaza ----
  {
    const g = new THREE.CircleGeometry(PLAZA.r, 56); g.rotateX(-PI / 2);
    const b = new Batch(); B.to(b);
    emit(geoSrc('plaza', () => g, true), null, 0xa29a8a, PAT.COBBLE, { occ: 0 });
    torus(0, 0.02, 0, PLAZA.r, 0.14, 4, 56, 0x8a8478, PAT.STONE, { rx: PI / 2, occ: 0 });
    const m = new THREE.Mesh(b.toGeometry(), worldMat({ rough: 0.9 }));
    m.position.y = 0.035; m.receiveShadow = true; scene.add(m);
    B.to(OUT);
  }
  // fountain
  B.push(0, 0, 0, 0);
  cyl(0, 0, 0, 2.7, 2.8, 0.65, 8, 0x9a948a, PAT.STONE, { r0: PI / 8 });
  cyl(0, 0.65, 0, 2.85, 2.85, 0.12, 8, 0xb0aa9e, PAT.STONE, { r0: PI / 8 });
  cyl(0, 0, 0, 0.45, 0.6, 1.9, 8, 0xa8a296, PAT.STONE, { r0: PI / 8 });
  lathe(0, 1.8, 0, [[0.2, 0], [0.8, 0.2], [1.05, 0.42], [0.95, 0.45], [0.001, 0.3]], 12, 0xb0aa9e, PAT.STONE);
  cyl(0, 2.2, 0, 0.12, 0.2, 0.7, 8, 0xa8a296, PAT.STONE);
  sph(0, 2.95, 0, 0.18, MET.gold, PAT.METAL, { det: 1 });
  addCircW(0, 0, 2.9, -1, 2);
  B.pop();
  {
    const w1 = new THREE.Mesh(new THREE.CircleGeometry(2.55, 8).rotateX(-PI / 2).rotateY(PI / 8), makeWater(0.6));
    w1.position.set(0, 0.58, 0); w1.renderOrder = 1; scene.add(w1);
    const w2 = new THREE.Mesh(new THREE.CircleGeometry(0.95, 12).rotateX(-PI / 2), makeWater(0.25));
    w2.position.set(0, 2.18, 0); w2.renderOrder = 1; scene.add(w2);
  }
  // festival poles + lantern lines across the plaza
  const poles: GeomVec3[] = [];
  for (let k = 0; k < 8; k++) {
    const a = PI / 8 + k * PI / 4, r = 8.7, x = Math.sin(a) * r, z = Math.cos(a) * r;
    B.push(x, 0, z, -a);
    cyl(0, 0, 0, 0.12, 0.15, 4.7, 6, WOOD.dark, PAT.BARK);
    cyl(0, 4.7, 0, 0.0, 0.14, 0.3, 6, MET.gold, PAT.METAL);
    box(0, 3.6, 0.06, 0.05, 1.1, 0.4, k % 2 ? 0xb83a30 : 0xe0b23a, PAT.NOISE);
    colCirc(0, 0, 0.18, 0, 4);
    B.pop();
    poles.push([x, 4.45, z]);
  }
  const FEST: { p: THREE.Vector3; c: GeomColor }[] = [];
  const fcols = [0xff5a3a, 0xffc04a, 0xff8a2a, 0xe8e0a0, 0xff6aa0];
  for (let k = 0; k < 4; k++) FEST.push(...festivalLine(poles[k], poles[k + 4], 1.2, 13, fcols));
  for (let k = 0; k < 8; k++) FEST.push(...festivalLine(poles[k], poles[(k + 1) % 8], 0.7, 5, fcols));
  for (const f of FEST) addEmitter(f.p.x, f.p.y, f.p.z, { color: f.c, int: 0, range: 1, glow: 0.5, night: 1 });
  addEmitter(0, 3.6, 0, { color: 0xffb060, int: 9, range: 13, glow: 0, night: 1, prio: 1 });
  addEmitter(5.0, 3.4, 0, { color: 0xff9a50, int: 5, range: 9, glow: 0, night: 1 });
  addEmitter(-5.0, 3.4, 0, { color: 0xff9a50, int: 5, range: 9, glow: 0, night: 1 });
  // market stalls
  const stall = (x: number, z: number, goods: 'cloth' | 'produce' | 'pots', cloth: GeomColor) => { const ry = Math.atan2(-x, -z); marketStall(x, z, ry, { goods, cloth }); };
  stall(-5.6, 5.2, 'produce', 0xb83a30);
  stall(5.9, 4.9, 'cloth', 0x3a6a8a);
  stall(6.0, -5.0, 'pots', 0x6a8a3a);
  // harvest decorations round the plaza
  for (const [x, z, r] of [[-6.9, -4.6, 0.5], [-1.2, -8.2, -0.3], [0.8, 8.3, 0.2], [8.6, 0.6, 1.4]]) {
    hayBale(x, z, r); pumpkin(x + 0.3, 0.5, z + 0.1, 0.18); jackOLantern(x - 0.25, z - 0.1, 0.2, r, 0.5);
    pumpkin(x + 0.7, 0, z - 0.6, 0.24); pumpkin(x - 0.9, 0, z + 0.5, 0.16, 0xe8a03a);
  }
  for (const [x, z] of [[-2.6, 7.1], [2.6, -7.2], [-7.4, 1.6]]) bench(x, z, Math.atan2(-x, -z), 1.6, { back: true });
  noticeBoard(-9.2, -4.6, Math.atan2(9.2, 4.6));
  scarecrow(9.4, -3.2, -0.8);
  signpost(10.8, 7.4, 0.3, [0, PI * 0.5, PI]);
  well(-12.5, 13.0);
  // ---- lamp posts along the roads ----
  for (const [x, z] of [[-13, 6.6], [-26, 8.0], [-40, 9.2], [-54, 9.6], [13, 6.8], [25, 8.2], [55.5, 10.2], [-6.5, -12.5], [-19, -17], [17.5, -16.5], [11.5, 13.0], [-17.5, 11.5], [29, 16], [3.8, -12.0]]) lampPost(x, z);
  // ---- paths ----
  addPath(3.6, [[-92, 10], [-60, 9], [-40, 7.4], [-24, 6.0], [-12, 4.6], [-8.6, 3.2]]);
  addPath(3.6, [[8.6, 3.2], [16, 4.6], [28, 6.2], [36.5, 6.6]]);
  addPath(3.0, [[53.5, 6.8], [58, 8.2], [63, 10.8], [66.5, 13.5]]);
  addPath(2.6, [[-1.2, -8.8], [-3.2, -13], [-4.5, -16.6]]);
  addPath(2.4, [[-9.0, -2.6], [-13, -2.4], [-16.6, -2.0]]);
  addPath(2.4, [[-6.4, -6.6], [-14, -13.5], [-22, -20], [-28, -25], [-30, -26.2]]);
  addPath(2.4, [[6.3, -6.6], [14, -14], [21, -21], [26, -25.2]]);
  addPath(2.4, [[13, 4.5], [17, 1.5], [19.0, -1.0]]);
  addPath(2.4, [[22, 4.8], [25.5, 0.2]]);
  addPath(2.4, [[6.4, 6.6], [11, 11], [15, 15.6]]);
  addPath(2.2, [[-15.5, 4.8], [-18.5, 10.5], [-19, 16.4]]);
  addPath(2.2, [[28, 6.5], [29.5, 14], [30, 21], [30.2, 25.8]]);
  addPath(2.0, [[36.5, 27], [40.5, 28]]);
  addPath(2.2, [[-22, -20], [-20.5, -26.5], [-17, -33], [-12.5, -39], [-9.6, -42.4], [MOUTH.x, MOUTH.z + 3.2]]);
  // ---- bridge over the river ----
  {
    const z0 = 6.6, xa = 36.2, xb = 53.6, xd0 = 40.4, xd1 = 49.4;
    const ya = Math.max(0, terrainH(xa, z0)), yb = Math.max(0, terrainH(xb, z0)), yd = Math.max(1.3, Math.max(ya, yb) + 0.7);
    const topAt = (x: number) => x < xd0 ? lerp(ya, yd, (x - xa) / (xd0 - xa)) : x > xd1 ? lerp(yd, yb, (x - xd1) / (xb - xd1)) : yd;
    B.reset(); B.to(OUT);
    const N = 30, W = 3.6, hw = W / 2 - 0.3;
    for (let i = 0; i < N; i++) {
      const x0 = xa + (i * (xb - xa)) / N, x1 = xa + ((i + 1) * (xb - xa)) / N, xm = (x0 + x1) / 2;
      const y0 = topAt(x0), y1 = topAt(x1), top = Math.min(y0, y1), u = (xm - 39.2) / (50.6 - 39.2);
      const archBot = u > 0 && u < 1 ? WATER_Y + Math.sin(u * PI) * (yd - 0.65 - WATER_Y) : -1.8;
      const bot = Math.min(archBot, top - 0.5);
      box(xm, bot, z0, x1 - x0 + 0.02, top - 0.02 - bot, W, 0x9a9488, PAT.STONE, { uv: 0 });
      quad([x0, y0 + 0.01, z0 + hw], [x1, y1 + 0.01, z0 + hw], [x1, y1 + 0.01, z0 - hw], [x0, y0 + 0.01, z0 - hw], 0xa8a092, PAT.COBBLE, { occ: 0 });
      const L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      for (const sd of [-1, 1]) box(xm, (y0 + y1) / 2 - 0.25, z0 + sd * (W / 2 - 0.15), L + 0.03, 0.95, 0.3, 0xa8a296, PAT.STONE, { rz: ang });
    }
    for (const sd of [-1, 1]) for (const x of [xa, xb]) box(x, topAt(x) - 0.2, z0 + sd * (W / 2 - 0.15), 0.45, 1.2, 0.45, 0xb0aa9e, PAT.STONE);
    walkRamp((xa + xd0) / 2, z0, W - 0.5, xd0 - xa, ya, yd, PI / 2);
    walkRect((xd0 + xd1) / 2, z0, xd1 - xd0, W - 0.5, yd);
    walkRamp((xd1 + xb) / 2, z0, W - 0.5, xb - xd1, yb, yd, -PI / 2);
    for (const s of [-1, 1]) addColW((xa + xb) / 2, z0 + s * (W / 2 - 0.15), (xb - xa) / 2 + 0.2, 0.18, 1, 0, -2, 3.5);
    lampPost(xa - 0.6, z0 + 2.4); lampPost(xb + 0.6, z0 - 2.4);
  }
  // ---- fisher's dock on the river ----
  {
    const z0 = 28, x0 = 39.6, x1 = 44.2;
    DOCK.y = Math.max(0.16, terrainH(x0 + 0.4, z0) + 0.1);
    const y = DOCK.y;
    B.reset(); B.to(OUT);
    box((x0 + x1) / 2, y - 0.12, z0, x1 - x0, 0.12, 1.8, WOOD.mid, PAT.PLANK);
    for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.2]) for (const s of [-1, 1]) cyl(x, -1.6, z0 + s * 0.8, 0.09, 0.1, 1.95, 6, WOOD.dark, PAT.BARK);
    walkRect((x0 + x1) / 2, z0, x1 - x0, 1.8, y);
    barrel(x1 - 0.5, z0 + 0.55, { h: 0.6, r: 0.22, y });
    crate(x0 + 1.2, z0 - 0.5, 0.2, 0.4, { y });
  }
  // ---- pond ----
  B.reset(); B.to(VEG);
  for (let i = 0; i < 10; i++) { const a = rnd(0, TAU), r = rnd(1.5, POND.r - 2); cyl(POND.x + Math.cos(a) * r, WATER_Y + 0.02, POND.z + Math.sin(a) * r, 0.38, 0.38, 0.02, 9, 0x4a7a3a, 0, { occ: 0 }); if (R() < 0.4) sph(POND.x + Math.cos(a) * r + 0.1, WATER_Y + 0.08, POND.z + Math.sin(a) * r, 0.07, 0xf0d8e8, 0, { det: 0, occ: 0 }); }
  for (let i = 0; i < 14; i++) { const a = rnd(0, TAU); reeds(POND.x + Math.cos(a) * (POND.r - 0.6), POND.z + Math.sin(a) * (POND.r - 0.6), 5); }
  for (let i = 0; i < 26; i++) { const z = rnd(-80, 80); let x = 0; for (let k = 0; k < RIVER.length - 1; k++) if (z >= RIVER[k][1] && z <= RIVER[k + 1][1]) x = lerp(RIVER[k][0], RIVER[k + 1][0], (z - RIVER[k][1]) / (RIVER[k + 1][1] - RIVER[k][1])); const side = R() < 0.5 ? -1 : 1; if (Math.abs(z - 6.6) < 5 || Math.abs(z - 28) < 3) continue; reeds(x + side * rnd(3.2, 4.2), z, 6); }
  // ---- gardens, pens, fields ----
  B.reset(); B.to(OUT);
  // pumpkin patch & scarecrow west of the weaver
  for (let i = 0; i < 26; i++) { const x = -34 + (i % 6) * 1.5 + rnd(-0.3, 0.3), z = 24 + Math.floor(i / 6) * 1.6 + rnd(-0.3, 0.3); pumpkin(x, 0, z, rnd(0.18, 0.34), pick([0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a])); }
  for (let i = 0; i < 18; i++) { const x = -34 + rnd(0, 8), z = 24 + rnd(0, 6.4); box(x, terrainH(x, z), z, rnd(0.5, 1.0), 0.04, 0.1, 0x4a6a2a, PAT.LEAF, { ry: rnd(0, 3), occ: 0 }); }
  scarecrow(-30.5, 27.0, 0.6);
  fence([[-35.2, 22.8], [-35.2, 31.4], [-25.0, 31.4], [-25.0, 22.8], [-28.5, 22.8]], { ground: true });
  NO_GRASS.push({ x: -30, z: 27, r: 5.5 });
  // chicken pen & coop
  fence([[-14.5, 24.5], [-14.5, 30.5], [-7.5, 30.5], [-7.5, 24.5], [-10.0, 24.5]], { h: 0.8 });
  B.push(-12.8, gy(-12.8, 29.2), 29.2, 0); box(0, 0.3, 0, 1.8, 1.0, 1.2, WOOD.mid, PAT.PLANK); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * 0.8, 0, sz * 0.5, 0.08, 0.3, 0.08, WOOD.dark);
  B.push(0, 1.3, 0, 0); box(0, 0, -0.35, 2.0, 0.06, 0.8, 0xa2462f, PAT.TILE, { rx: -0.45, uv: 3 }); box(0, 0, 0.35, 2.0, 0.06, 0.8, 0xa2462f, PAT.TILE, { rx: 0.45, uv: 3 }); B.pop();
  box(0, 0.3, 0.62, 0.35, 0.4, 0.04, 0x2a1e16); colBox(0, 0, 1.9, 1.3, 0, 1.6); B.pop();
  hayBale(-9.0, 29.4, 0.2);
  // wheat field & windmill
  buildWheat(61, 27, 14, 9, 0.15);
  NO_GRASS.push({ x: 61, z: 27, r: 8.5 });
  fence([[53.5, 21.5], [53.5, 32.5], [68.5, 32.5], [68.5, 21.5], [58, 21.5]], { ground: true, c: 0x8a6a48 });
  buildWindmill(68, 13.5);
  fence([[70, -6], [70, 6], [84, 6], [84, -6], [74, -6]], { ground: true, c: 0x8a6a48 });
  // graveyard beside the chapel
  B.reset(); B.to(OUT);
  fence([[31.6, -26.5], [31.6, -40], [41, -40], [41, -26.5], [35, -26.5]], { c: 0x3a3a3a, h: 1.0 });
  let gk = 0;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) gravestone(33.4 + i * 2.1 + rnd(-0.3, 0.3), -29 - r * 3.4 + rnd(-0.3, 0.3), 0, gk++);
  jackOLantern(36.8, -36.8, 0.22, 0.3); jackOLantern(34.2, -30.4, 0.2, -0.4);
  // woodland bits
  cart(-44, 4, 1.2);
  woodpile(-9.5, 22.2, 0.3);
  hayBale(55.5, 17.5, 0.5); hayBale(56.1, 16.8, 1.6, 0.5); hayBale(55.2, 16.6, 1.1);
  B.ground = -1;
}
