// ---- dressing: the cellar ---------------------------------------------------------------------
function dressCellar(I: Building, P: number, CY: number, CC: number) {
  ugIn('cellar', () => {
    // stairs down from the taproom, built in the inn's own frame
    I.frame(); B.to(ugBatch('cellar')); B.occ = 0;
    stairs(3.2, -4.02, PI / 2, 1.35, 4.4, CY - P, I.levels[0], { open: 'L', c: WOOD.mid });
    I.frame(); B.to(ugBatch('cellar')); B.occ = 0;
    B.push(0, CY - P, 0, 0);
    const H = CC - CY;
    // stone pillars holding up the taproom
    for (const [x, z] of [[-2.6, 0.3], [2.3, 0.3]]) {
      box(x, 0, z, 0.66, H, 0.66, 0x8a8070, PAT.STONE, { occ: 1 });
      box(x, H - 0.3, z, 0.86, 0.3, 0.86, 0x7a7062, PAT.STONE, { occ: 1 });
      box(x, 0, z, 0.86, 0.25, 0.86, 0x7a7062, PAT.STONE, { occ: 0 });
      colBox(x, z, 0.7, 0.7, 0, H);
      wallLantern(x, 1.75, z + 0.33, 0, { night: 0, int: 4.5, range: 8 });
    }
    // barrels racked along the north wall, wine down the west wall either side of the old door
    barrelRack(-4.65, -4.1, 0, 3, 2); barrelRack(-1.85, -4.1, 0, 3, 2);
    wineRack(-6.32, -2.75, PI / 2, 2.2, 2.3); wineRack(-6.32, 2.75, PI / 2, 2.2, 2.3);
    { // the rack that hides the tunnel — swung open on its hinge
      const ry = PI / 2 - 1.3, hx = -6.32, hz = 1.3;
      wineRack(hx + 1.1 * Math.cos(ry), hz - 1.1 * Math.sin(ry), ry, 2.2, 2.3, { empty: 0.5 });
      box(hx, 0, hz, 0.12, 2.3, 0.12, MET.iron, PAT.METAL);
    }
    // kegs and casks in the east end, crates under the high end of the stair
    barrel(5.85, 1.1, { h: 1.25, r: 0.52 }); barrel(5.85, 2.55, { h: 1.25, r: 0.52 }); barrel(4.65, 3.45, { h: 0.9, r: 0.36 });
    for (const z of [1.1, 2.55]) { box(5.3, 0.55, z, 0.12, 0.1, 0.1, MET.brass, PAT.METAL); }
    crate(4.55, -4.15, 0.2, 0.62); crate(5.35, -4.05, -0.25, 0.55); crate(5.0, -4.1, 0.5, 0.42, { y: 0.62, nocol: true });
    // shelves of preserves, sacks of flour, the cellarman's table
    shelfUnit(-3.6, 3.78, PI, 2.2, 2.0); shelfUnit(-1.1, 3.78, PI, 2.0, 2.0);
    wallShelf(2.1, 1.25, 3.95, PI, 1.6, 'jars');
    for (let i = 0; i < 4; i++) cyl(1.5 + i * 0.4, 1.29, 3.95, 0.16, 0.16, 0.12, 12, 0xe0b84a, PAT.NOISE);
    sack(3.3, 3.62); sack(3.85, 3.35, 1.0, 0xb8a47a); sack(3.55, 2.85, 2.0); sack(3.0, 3.1, 0.4, 0xd8ccb0);
    table(1.6, 1.9, 0, 1.7, 0.8, { c: WOOD.dark });
    candle(1.1, 0.79, 1.75, { light: true, int: 2.2, range: 5 });
    box(1.75, 0.79, 1.95, 0.42, 0.06, 0.3, 0x6a2a1a, PAT.NOISE, { ry: 0.2 }); box(1.75, 0.85, 1.95, 0.4, 0.01, 0.28, 0xefe4c8, 0, { ry: 0.2 });
    mug(2.2, 0.79, 1.7); bottle(2.05, 0.79, 2.15, 0x2a3f1a);
    hangingMeat(-2.2, H - 0.12, 2.4, 4); hangingMeat(-0.1, H - 0.12, -1.2, 3, 0.3);
    // a mousetrap baited with cheese, and plenty of cobwebs
    box(-5.1, 0, 0.1, 0.25, 0.03, 0.12, WOOD.light, PAT.PLANK); box(-5.1, 0.03, 0.1, 0.22, 0.02, 0.02, MET.steel); box(-5.0, 0.03, 0.12, 0.06, 0.05, 0.05, 0xe0b84a);
    cobweb(-6.55, H - 0.1, -4.65, PI / 4, 1.1); cobweb(6.55, H - 0.1, 4.05, -PI * 0.75, 0.9); cobweb(-6.55, H - 0.1, 4.05, PI * 0.75, 0.8);
    rug(0.1, -0.9, 0, 1.4, 2.6, 0x5a3a2a);
    B.pop();
  });
  UGP.dunstan = I.localY(-3.3, CY - P, -2.55);
  UGP.cellarRats = ([[-5.7, -2.7], [-5.7, -0.7], [-4.2, 3.3], [0.6, 3.35]] as RegionPoint[]).map((p): CoreVec3 => [I.local(p[0], p[1])[0], I.local(p[0], p[1])[1], CY]);
}

// ---- dressing: Orrin's undercroft ---------------------------------------------------------------------
function dressVault(T: Building, PT: number, VY: number) {
  const wallPos = (k: number, inset = 0.25) => { const a = k * PI / 4, d = 4.6 * Math.cos(PI / 8) - 0.38 - inset; return [Math.sin(a) * d, Math.cos(a) * d, a + PI]; };
  ugIn('vault', () => {
    T.frame(); B.to(ugBatch('vault')); B.occ = 0;
    stairs(-2.55, 0, 0, 1.1, 4.5, VY - PT, T.levels[0], { open: 'R', c: 0x5d5f6c });
    T.frame(); B.to(ugBatch('vault')); B.occ = 0;
    B.push(0, VY - PT, 0, 0);
    // the summoning circle and the Hearthstone's cradle, empty
    magicCircle(0.75, 0.2, 1.35, 0xa080ff);
    B.push(0.75, 0, 0.2, 0);
    cyl(0, 0, 0, 0.3, 0.38, 0.12, 8, 0x4a4c58, PAT.STONE, { r0: PI / 8 }); cyl(0, 0.12, 0, 0.14, 0.2, 0.75, 8, 0x5a5c68, PAT.STONE, { r0: PI / 8 });
    cyl(0, 0.87, 0, 0.26, 0.16, 0.1, 8, 0x4a4c58, PAT.STONE, { r0: PI / 8 }); colCirc(0, 0, 0.42, 0, 1.2);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; cyl(Math.cos(a) * 0.15, 0.97, Math.sin(a) * 0.15, 0.012, 0.02, 0.26, 4, MET.iron, PAT.METAL, { rz: Math.cos(a) * 0.45, rx: -Math.sin(a) * 0.45 }); }
    torus(0, 1.0, 0, 0.13, 0.02, 4, 12, MET.brass, PAT.METAL, { rx: PI / 2 });
    B.pop();
    // three tall candles on an iron stand beside the cradle: they were burning when it happened
    B.push(1.95, 0, -0.55, 0.4);
    cyl(0, 0, 0, 0.18, 0.22, 0.06, 8, MET.iron, PAT.METAL); cyl(0, 0.06, 0, 0.025, 0.03, 1.05, 6, MET.iron, PAT.METAL);
    box(0, 1.1, 0, 0.5, 0.03, 0.06, MET.iron, PAT.METAL);
    for (const k of [-0.21, 0, 0.21]) cyl(k, 1.12, 0, 0.03, 0.032, 0.22 + Math.abs(k) * 0.3, 6, 0xf1e4c0);
    colCirc(0, 0, 0.25, 0, 1.4);
    { const p = B.wp(0, 1.42, 0); kfire('vault', 'candle', p.x, p.y, p.z, { s: 0.55, lit: false, ug: true, zone: 'vault', int: 3, range: 6, label: 'the candles by the cradle', memory: 'vault' }); }
    B.pop();
    light(0.75, 1.6, 0.2, { color: 0x8a70d8, int: 2.5, range: 7, flick: 0.06, glow: 0.4, prio: 3 });
    // the invisible hat, on top of the bookshelf, for those who look properly
    { const [x, z, a] = wallPos(4, 0.45); B.push(x, 2.52, z, a); UGP.hatInvisible = B.wp(0, 0, 0); B.pop(); }
    // books, a strongbox, jars of things best not named
    { const [x, z, a] = wallPos(4, 0.2); bookshelf(x, z, a, { w: 1.9, h: 2.5, n: 6, c: 0x3a2a3a }); }
    { const [x, z, a] = wallPos(0, 0.5); chest(x - 0.4, z, a, 0x4a2a3a); coinPile(x + 0.75, z - 0.15, 0.3); }
    { const [x, z, a] = wallPos(7, 0.2); wallShelf(x, 1.15, z, a, 1.5, 'jars'); wallShelf(x, 1.7, z, a, 1.5, 'bottles'); }
    { const [x, z] = wallPos(1, 0.75); crystalCluster(x, z, 0.9, 0x7ac8ff, { int: 3.5 }); }
    for (const k of [0, 1, 3, 4, 7]) { const [x, z, a] = wallPos(k, -0.02); if (k === 4) continue; B.push(x, 1.55, z, a + PI); box(0, 0, -0.04, 0.42, 0.62, 0.08, 0x3e4050, PAT.STONE); box(0, 0.12, 0.005, 0.16, 0.32, 0.02, 0x8ab0ff, 0, { em: 1.8, occ: 0 }); B.pop(); }
    { const [x, z] = wallPos(3, 0.95); cage(x, z, 0.62, 1.75); UGP.imp = T.localY(x, VY - PT, z); }
    rug(0.75, 0.2, 0, 3.3, 3.3, 0x2a1e3a);
    { const [x, z, a] = wallPos(6, 0.15); torchSconce(x, 1.6, z, a + PI, { color: 0x8a6aff, int: 3 }); }
    B.pop();
  });
}

// ---- dressing: tunnels and the smugglers' den ---------------------------------------------------------------
function dressTunnels(den: RegionPoint, DY: number, cA: RegionPoint, cB: RegionPoint, cC: RegionPoint) {
  const [dx, dz] = den;
  ugIn('den', () => {
    B.reset(); B.to(ugBatch('den')); B.occ = 0; B.push(0, DY, 0, 0);
    const tx = dx - 1.0, tz = dz + 1.0;    // card table in the south-west corner
    table(tx, tz, 0.08, 1.5, 0.9);
    stool(tx - 0.95, tz + 0.1); stool(tx + 0.95, tz + 0.05); stool(tx, tz + 0.85);
    for (let i = 0; i < 8; i++) box(tx + rnd(-0.55, 0.55), 0.79, tz + rnd(-0.3, 0.3), 0.09, 0.006, 0.13, pick([0xf4ecd8, 0xe8dcc0, 0xd84a3a]), 0, { ry: rnd(0, 3), occ: 0 });
    for (let i = 0; i < 6; i++) cyl(tx - 0.3 + rnd(-0.2, 0.2), 0.79, tz + 0.15 + rnd(-0.15, 0.15), 0.035, 0.035, 0.012 + i * 0.012, 7, MET.gold, PAT.METAL);
    candle(tx + 0.45, 0.79, tz - 0.25, { light: true, int: 2.6, range: 5 });
    bottle(tx - 0.45, 0.79, tz + 0.25, 0x3a1a10); mug(tx + 0.3, 0.79, tz + 0.3);
    barrel(dx - 2.6, dz + 2.05); barrel(dx - 1.95, dz + 2.2, { h: 0.7, r: 0.27 });
    crate(dx - 2.6, dz - 0.35, 0.2, 0.6); crate(dx - 2.6, dz - 0.35, 0.6, 0.45, { y: 0.6, nocol: true });
    crate(dx + 2.5, dz - 1.95, 0.1, 0.7); crate(dx + 1.75, dz - 2.0, -0.2, 0.5); sack(dx + 2.6, dz - 1.2, 0.3);
    // a bedroll, a map of the tunnels and a lantern on a post
    rug(dx + 1.0, dz + 2.05, 0, 1.9, 0.8, 0x4a3a5a); box(dx + 0.3, 0.01, dz + 2.05, 0.4, 0.14, 0.6, 0xd8ccb0, PAT.NOISE);
    box(dx - 1.6, 0.9, dz - 2.56, 1.3, 0.85, 0.02, 0xe8dcb8, PAT.NOISE);
    for (const [a, b] of [[[-0.5, 0.2], [0.4, -0.1]], [[0.4, -0.1], [0.5, 0.3]], [[-0.1, 0.05], [-0.2, -0.3]]]) {
      const x0 = dx - 1.6 + a[0], y0 = 1.32 + a[1], x1 = dx - 1.6 + b[0], y1 = 1.32 + b[1];
      box((x0 + x1) / 2, (y0 + y1) / 2, dz - 2.54, Math.hypot(x1 - x0, y1 - y0), 0.025, 0.01, 0x8a2a1a, 0, { rz: Math.atan2(y1 - y0, x1 - x0), occ: 0 });
    }
    sph(dx - 1.1, 1.62, dz - 2.53, 0.04, 0xc82a2a, 0, { det: 0, sz: 0.4 });
    postLantern(dx + 1.4, dz - 0.9, 0.6);
    cobweb(dx + 3.15, 2.8, dz - 2.55, -PI / 4, 0.9);
    B.pop();
  });
  ugIn('tunnels', () => {
    B.reset(); B.to(ugBatch('tunnels')); B.occ = 0;
    // lanterns on the walls, roughly every other stretch
    for (const r of UGR) {
      if (r.zone !== 'tunnels' || !r.seg || r.stairs) continue;
      const s = r.seg, L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      if (L < 3.5) continue;
      const ux = (s.b[0] - s.a[0]) / L, uz = (s.b[1] - s.a[1]) / L, nlx = -uz, nlz = ux;
      const t = 0.5, x = lerp(s.a[0], s.b[0], t) + nlx * (s.w / 2 - 0.05), z = lerp(s.a[1], s.b[1], t) + nlz * (s.w / 2 - 0.05);
      wallLantern(x, lerp(s.ya, s.yb, t) + 1.85, z, Math.atan2(-nlx, -nlz), { night: 0, int: 4, range: 8 });
    }
    // crates and casks left along the way
    const along = (a: RegionPoint, b: RegionPoint, t: number, side: number, w: number): RegionPoint => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; return [lerp(a[0], b[0], t) + nx * side * w, lerp(a[1], b[1], t) + nz * side * w]; };
    { const [x, z] = along(cA, cB, 0.25, 1, 0.75); B.push(0, lerp(UGP.DY, UGP.DY + 0.35, 0.25), 0, 0); crate(x, z, 0.3, 0.6); crate(x + 0.1, z - 0.6, -0.2, 0.45); B.pop(); }
    { const [x, z] = along(cB, cC, 0.7, -1, 0.7); B.push(0, lerp(UGP.DY + 0.35, UGP.DY + 0.75, 0.7), 0, 0); barrel(x, z); B.pop(); }
    // where the north tunnel caved in: a fallen beam and a wall of rubble (a flare will shift it)
    { const [x, z] = UGP.collapse, y = lerp(UGP.DY + 0.35, UGP.DY + 0.75, 0.48);
      const rb = new Batch(true), cols = [];
      withLocal(() => {
        B.to(rb); B.occ = 0;
        for (let i = 0; i < 9; i++) sph(x + rnd(-1.0, 1.0), y + rnd(0.1, 1.4), z + rnd(-0.5, 0.5), rnd(0.35, 0.6), vary(0x6e6458, 0.1), PAT.ROCK, { det: 1, jit: 0.3, sy: 0.8, occ: 0 });
        rubble(x, z, 18, 1.1, 0x6a5e50);
        B.push(x + 0.2, y + 0.9, z - 0.2, 0.5, 0, 0.35); box(0, 0, 0, 2.6, 0.2, 0.2, WOOD.dark, PAT.BARK); B.pop();
      });
      const m = new THREE.Mesh(rb.toGeometry(), UGMAT!); m.matrixAutoUpdate = false; m.userData.ug = 'tunnels'; m.visible = false; scene.add(m); UGM.push(m);
      cols.push(addColW(x, z, 1.3, 0.6, 1, 0, y - 0.5, y + 2.6, 'ug'));
      BREAKABLES.push({ id: 'collapse', x, z, y, r: 1.4, mesh: m, cols, ug: true, broken: false });
      B.push(0, y, 0, 0); boulder(x + 1.6, z + 0.9, 0.5, 0x6e6458, { y: 0 }); B.pop(); }
    { const x = -16.4, z = -44.2, y = UGP.DY + 0.75; B.push(0, y, 0, 0); sack(x + 0.3, z, 0.4, 0x5a4a3a); B.pop(); UGP.nettleSack = { x, z, y }; }
    cobweb(cB[0] - 1.1, UGP.DY + 2.6, cB[1] + 0.4, PI / 2, 0.9);
  });
  UGP.ratRuns = [
    [[cA[0], cA[1] - 0.5, UGP.DY], [cB[0] - 0.6, cB[1], UGP.DY + 0.35]],
    [[-9.6, -21.6, UGP.CY + 0.05], [-12.2, -22.4, UGP.CY + 0.12]],
    [[-21.4, -28.6, lerp(UGP.DY, UGP.VY, 0.4)], [-24.6, -30.6, UGP.VY]],
  ];
}

// ---- dressing: the troll's cave ---------------------------------------------------------------------------------
function dressCave(F: number) {
  ugIn('cave', () => {
    B.reset(); B.to(ugBatch('cave')); B.occ = 0; B.push(0, F, 0, 0);
    // the troll's nest against the back wall, his club, his supper and his hoard
    const tx = -6.2, tz = -66.0;
    UGP.troll = { x: tx, y: F, z: tz };
    lathe(tx, -0.02, tz + 0.3, [[0.001, 0], [2.5, 0], [2.3, 0.22], [1.6, 0.38], [0.001, 0.32]], 16, 0xb89a52, PAT.STRAW, { sx: 1.25 });
    for (let i = 0; i < 4; i++) box(tx + rnd(-1.6, 1.6), 0.3, tz + rnd(-0.4, 1.4), rnd(0.8, 1.3), 0.08, rnd(0.6, 1.0), pick([0x4a3a2a, 0x6a5a48, 0x3a2e24]), PAT.NOISE, { ry: rnd(0, 3), rx: rnd(-0.1, 0.1) });
    B.push(tx + 3.0, 0, tz - 0.7, -0.4, 0, 0.25);   // the club, leaning on the wall
    cyl(0, 0, 0, 0.13, 0.09, 2.2, 7, 0x6a4a30, PAT.BARK); sph(0, 2.15, 0, 0.32, 0x5a3e28, PAT.BARK, { det: 1, jit: 0.25, sy: 1.4 });
    for (let i = 0; i < 5; i++) cyl(0, 1.9 + i * 0.12, 0, 0.0, 0.07, 0.22, 4, 0x8a8a8a, PAT.METAL, { rz: PI / 2, ry: i * 1.3 });
    B.pop();
    colCirc(tx + 3.0, tz - 0.7, 0.3, -0.5, 2.5);
    bones(tx - 2.6, tz + 1.4, 7); bones(tx + 2.3, tz + 2.3, 5); skull(tx + 1.3, 0.3, tz + 2.6, 0.6, 1.8);
    // campfire with a pumpkin on the spit
    const fx = -5.3, fz = -61.4;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; sph(fx + Math.cos(a) * 0.62, 0.05, fz + Math.sin(a) * 0.62, 0.17, vary(0x6a645c, 0.1), PAT.STONE, { det: 0, jit: 0.2, sy: 0.7 }); }
    fire(fx, 0.02, fz, 0.95, { int: 9, range: 10, color: 0xff7a2a, kf: 'troll_fire', lit: false, label: 'the troll\u2019s fire' });
    for (const s of [-1, 1]) { B.push(fx + s * 0.85, 0, fz, 0); cyl(0, 0, 0, 0.03, 0.04, 1.2, 5, WOOD.dark, PAT.BARK); cyl(0, 1.1, 0, 0.02, 0.03, 0.25, 4, WOOD.dark, 0, { rz: s * 0.5 }); B.pop(); }
    cyl(fx + 1.1, 1.12, fz, 0.03, 0.03, 2.2, 5, WOOD.mid, 0, { rz: PI / 2 });
    pumpkin(fx, 0.82, fz, 0.3, 0xc8561a);
    colCirc(fx, fz, 0.9, -0.5, 1.4);
    // stolen goods: a hill of pumpkins, a crate stencilled for Farmer Wil, festival lanterns
    const px = 0.1, pz = -60.4;
    for (let i = 0; i < 11; i++) { const a = rnd(0, TAU), d = rnd(0, 0.9); pumpkin(px + Math.cos(a) * d, i > 7 ? 0.3 : 0, pz + Math.sin(a) * d, rnd(0.2, 0.36), pick([0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a])); }
    crate(px - 1.2, pz + 1.1, 0.4, 0.6); box(px - 1.2, 0.3, pz + 1.41, 0.36, 0.12, 0.01, 0x2a2018, 0, { ry: 0.4 });
    colCirc(px, pz, 1.0, -0.5, 1.2);
    // the hoard
    coinPile(-13.1, -63.6, 0.95);
    chest(-14.5, -62.0, 0.9, 0x5a3a24); chest(-11.9, -65.2, -0.6, 0x4a2a1a);
    B.push(-12.3, 0.02, -61.9, 0.7, 0, PI / 2 - 0.15); armorStand(0, 0, 0); B.pop();
    for (let i = 0; i < 3; i++) box(-14.0 + i * 0.35, 0.05, -64.8 + i * 0.2, 0.06, 0.02, 1.0, MET.steel, PAT.METAL, { ry: 0.6 + i * 0.5 });
    B.push(-15.0, 0.25, -64.2, 0.3, 1.2); cyl(0, 0, 0, 0.42, 0.42, 0.06, 12, 0x7a2a2a, PAT.NOISE); sph(0, 0.06, 0, 0.11, MET.gold, PAT.METAL, { det: 0, sy: 0.4 }); B.pop();
    colCirc(-13.1, -63.6, 1.1, -0.5, 1.0);
    // the missing sheep, penned with sticks
    fence([[-2.9, -55.4], [-2.9, -57.9], [-0.2, -57.9], [-0.2, -55.4], [-1.9, -55.4]], { c: 0x5a4a38, h: 0.8 });
    UGP.sheepPen = [-2.6, -57.6, -0.5, -55.7];
    // a still pool fed by drips
    { const x = -11.4, z = -58.4;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; sph(x + Math.cos(a) * 1.6, 0.02, z + Math.sin(a) * 1.25, rnd(0.18, 0.32), vary(0x5f5850, 0.1), PAT.STONE, { det: 0, jit: 0.25, sy: 0.5 }); }
      cyl(x, -0.03, z, 1.55, 1.55, 0.05, 18, 0x10181a, 0, { sz: 0.78 });
      colCirc(x, z, 1.4, -0.5, 0.6);
      UGP.pool = { x, y: F + 0.05, z }; }
    // stalagmites, boulders and bones around the edges
    for (const [x, z, h] of [[-15.6, -55.6, 1.6], [-16.0, -58.6, 1.1], [-15.4, -64.6, 2.0], [-10.8, -67.5, 1.4], [-1.2, -66.4, 1.8], [1.0, -61.2, 1.2], [1.3, -56.6, 1.5], [-4.8, -53.6, 1.0], [-12.6, -53.9, 0.9], [-8.8, -57.4, 0.7], [-2.8, -63.4, 0.6]]) stalagmite(x, z, h);
    for (const [x, z, s] of [[-16.2, -61.2, 0.8], [1.6, -64.0, 0.9], [-0.4, -53.9, 0.7], [-9.6, -68.0, 0.9]]) boulder(x, z, s, 0x6a645c, { y: 0 });
    bones(-8.6, -55.6, 5); bones(-2.4, -64.6, 4); bones(MOUTH.x + 0.8, -52.0, 4);
    // glowing things
    mushrooms(-15.9, -59.6, 7, 0x5af0d0); mushrooms(1.3, -58.0, 6, 0x7af08a); mushrooms(-10.6, -53.4, 6, 0x5ad8f0, { int: 1.6 }); mushrooms(-1.8, -67.0, 6, 0x5af0d0);
    mushrooms(MOUTH.x - 1.3, MOUTH.z - 3.4, 4, 0x5af0d0, { int: 1.2 });
    crystalCluster(-14.8, -65.6, 1.2, 0xb07aff); crystalCluster(1.2, -62.6, 1.0, 0x7ab0ff, { int: 2.5 });
    // grey daylight spilling in at the mouth
    light(MOUTH.x, 2.4, MOUTH.z - 1.2, { color: 0xc8d8ff, int: 3.5, range: 8, glow: 0, flick: 0, day: 1, prio: 1 });
    B.pop();
  });
  UGP.bats = [[-7.0, -60.0, F + 2.8, 2.6], [-10.0, -63.5, F + 3.1, 2.0], [-2.5, -59.5, F + 2.6, 1.7], [-12.5, -57.0, F + 2.9, 1.4]];
}
