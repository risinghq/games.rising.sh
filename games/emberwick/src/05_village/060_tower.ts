function buildTower() {
  // ======================= ORRIN'S TOWER (3 floors) ========================
  V.tower = buildOct({
    id: 'tower', name: "Orrin's Tower", sub: 'Wizard', x: -30, z: -31, R: 4.6, t: 0.38,
    levels: [0.3, 3.7, 7.1], wallTop: 10.4, floorNames: ['Alchemy lab', 'Library', 'Observatory'], mapColor: 0x4b4a78,
    style: { ext: 0x8e95a2, extPat: PAT.STONE, int: 0x8c877c, intPat: PAT.STONE, trim: 0x3a3040, sill: 0x6a6a74 },
    floorC: 0x77726a,
    open: (() => {
      const w = (o = {}) => wn(0, { w: 0.7, h: 1.4, b: 1.0, frame: 0x3a3040, ...o });
      const st = { glass: 'stained' };
      return {
        0: [[0, dr(0, 1.2, { h: 2.4, color: 0x3a2a4a })], [1, w()], [2, w(st)]],
        1: [[0, w()], [2, w(st)]],
        2: [[1, w()]],
        3: [[0, w()], [1, w()], [2, w(st)]],
        4: [[0, w()], [1, w()], [2, w(st)]],
        5: [[1, w()], [2, w(st)]],
        6: [[2, w(st)]],
        7: [[0, w()], [1, w()], [2, w(st)]],
      };
    })(),
    cellar: { hole: [-3.15, -2.25, -1.95, 2.25], rails: [[-1.92, -2.28, -1.92, 2.25], [-3.3, -2.28, -1.92, -2.28]] },
    stairs: [
      { from: 0, x: 2.15, z: 0, ry: 0, w: 1.1, len: 4.4, open: 'L', rails: [[1.45, -2.25, 1.45, 2.05], [1.45, -2.25, 2.95, -2.25]] },
      { from: 1, x: -2.15, z: 0, ry: PI, w: 1.1, len: 4.4, open: 'L', rails: [[-1.45, 2.25, -1.45, -2.05], [-1.45, 2.25, -2.95, 2.25]] },
    ],
    roof: { h: 7.6, oh: 0.6, c: 0x4b4a78, pat: PAT.SLATE },
    roofExtra: (b) => {
      const top = 10.4 + 0.2 + 7.6;
      cyl(0, top - 0.4, 0, 0.03, 0.08, 1.4, 6, MET.gold, PAT.METAL);
      sph(0, top + 1.05, 0, 0.26, 0xb69cff, 0, { det: 0, em: 2.2, sy: 1.5 });
      torus(0, top + 1.05, 0, 0.36, 0.025, 4, 16, MET.gold, PAT.METAL);
      SPARKLES.push({ p: B.wp(0, top + 1.05, 0), r: 0.6, c: col(0xc8b0ff), rate: 6 });
      light(0, top + 1.0, 0, { color: 0xa080ff, int: 6, range: 10, night: 1, glow: 1.6 });
    },
    furnish: (b, f) => {
      const wallPos = (k: number, inset = 0.25) => { const a = k * PI / 4, d = 4.6 * Math.cos(PI / 8) - 0.38 - inset; return [Math.sin(a) * d, Math.cos(a) * d, a + PI]; };
      if (f === 0) {
        cauldron(0.35, -0.45, { c: 0x5ae07a, kf: 'cauldron', label: 'the fire under the cauldron' });
        for (const k of [4, 5, 6]) { const [x, z, a] = wallPos(k, 0.15); wallShelf(x, 1.25, z, a, 1.6, 'bottles'); wallShelf(x, 1.8, z, a, 1.6, 'bottles'); }
        { const [x, z, a] = wallPos(4, 0.45); table(x, z, a, 1.5, 0.7, { c: WOOD.dark });
          B.push(x, 0, z, a); for (let i = 0; i < 4; i++) potion(-0.5 + i * 0.32, 0.79, 0, pick([0xd83a8a, 0x3ad8c8, 0xd8c83a, 0x8a3ad8])); B.pop(); }
        { const [x, z, a] = wallPos(1, 0.5);
          B.push(x, 0, z, a);
          for (let i = 0; i < 7; i++) cyl(rnd(-0.35, 0.35), 0, rnd(-0.2, 0.2), 0, rnd(0.07, 0.13), rnd(0.4, 0.9), 5, 0xb07aff, 0, { em: 1.6, rx: rnd(-0.3, 0.3), rz: rnd(-0.3, 0.3), occ: 0 });
          sph(0, 0, 0, 0.35, 0x5a5a64, PAT.STONE, { det: 0, sy: 0.4 });
          B.pop();
          light(x, 0.8, z, { color: 0xa070ff, int: 4, range: 6, glow: 1.0, flick: 0.05 });
          SPARKLES.push({ p: B.wp(x, 0.6, z), r: 0.5, c: col(0xc8a0ff), rate: 3, b, f: 0 }); }
        barrel(-1.25, -3.0, { h: 0.8, r: 0.28 }); crate(1.0, 3.0, 0.5, 0.5); sack(1.25, 2.3, 0.4);
        rug(0.35, -0.45, 0, 2.6, 2.6, 0x3a2a5a);
        hangingHerbs(0.4, 3.4, 1.2, 5);
        lanternHang(0.6, 2.9, 1.4, { night: 0, int: 3, range: 6, chain: 0.4 });
      } else if (f === 1) {
        for (const k of [0, 3, 4, 5]) { const [x, z, a] = wallPos(k, 0.2); bookshelf(x, z, a, { w: 1.9, h: 2.4, n: 6 }); }
        { const [x, z, a] = wallPos(6, 0.2); bookshelf(x, z, a, { w: 1.5, h: 2.0, n: 5 }); }
        table(0.0, -1.2, 0, 1.4, 0.8, { c: WOOD.dark }); chair(0.0, -0.55, PI, { cushion: 0x5a2a6a });
        box(-0.1, 0.79, -1.25, 0.6, 0.04, 0.42, 0xefe4c8, PAT.NOISE, { ry: 0.1 }); box(-0.1, 0.82, -1.25, 0.03, 0.03, 0.42, 0x6a3a2a, 0, { ry: 0.1 });
        candle(0.5, 0.79, -1.4, { light: true, int: 2 }); bottle(-0.55, 0.79, -1.4, 0x2a2a5a, 0.8);
        globe(0.95, 1.2); armchair(-0.6, 1.4, PI * 0.85, 0x5a2a6a);
        rug(0, -0.1, 0, 2.6, 2.2, 0x2a3a5a);
        lanternHang(0, 2.9, 0.2, { night: 0, int: 4, range: 7, chain: 0.4 });
        SPARKLES.push({ p: B.wp(0, 1.6, -1.2), r: 0.8, c: col(0xffe8a0), rate: 1.5, b, f: 1 });
      } else {
        telescope(1.85, -1.9, -PI / 4);
        rug(0, 0.1, 0, 3.0, 3.0, 0x1e2a5a);
        // orrery: brass rings & planets on a slowly turning arm (animated mesh)
        B.push(0, 0, 0.5, 0); cyl(0, 0, 0, 0.28, 0.34, 0.08, 10, WOOD.dark); cyl(0, 0.08, 0, 0.05, 0.05, 1.0, 6, MET.brass, PAT.METAL); colCirc(0, 0, 0.5, 0, 1.6); B.pop();
        const g = b.furnGroup(2), ob = new Batch(), base = B.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.12, 0.5));
        withLocal(() => {
          B.to(ob);
          ball(0, 0, 0, 0.13, 0xffc04a, 0, { em: 1.8 });
          for (let i = 0; i < 4; i++) { const r = 0.3 + i * 0.16, a = i * 1.9; box(Math.cos(a) * r / 2, -0.01, Math.sin(a) * r / 2, r, 0.015, 0.015, MET.brass, PAT.METAL, { ry: -a }); ball(Math.cos(a) * r, 0, Math.sin(a) * r, 0.04 + i * 0.012, [0x8ab0d8, 0xd87a4a, 0x6ad89a, 0xd8c8a0][i], 0); }
          torus(0, 0, 0, 0.62, 0.012, 4, 24, MET.brass, PAT.METAL, { rx: PI / 2 + 0.3 });
        });
        const om = new THREE.Mesh(ob.toGeometry(), g.mat); om.matrixAutoUpdate = false; om.castShadow = true; g.extra.push(om);
        const rotM = new THREE.Matrix4();
        ANIMS.push((dt, t) => { rotM.makeRotationY(t * 0.25); om.matrix.multiplyMatrices(base, rotM); });
        B.push(-1.2, 0, 1.9, 0); cyl(0, 0, 0, 0.2, 0.25, 0.9, 6, WOOD.dark, PAT.PLANK); ball(0, 1.05, 0, 0.2, 0xc6a8ff, 0, { em: 1.2 }); torus(0, 0.92, 0, 0.16, 0.03, 4, 10, MET.brass, PAT.METAL, { rx: PI / 2 }); colCirc(0, 0, 0.3, 0, 1.3); B.pop();
        light(-1.2, 1.4, 1.9, { color: 0xb090ff, int: 3.5, range: 6, glow: 0.8, flick: 0.04 });
        SPARKLES.push({ p: B.wp(-1.2, 1.05, 1.9), r: 0.3, c: col(0xd8c0ff), rate: 2, b, f: 2 });
        { const [x, z, a] = wallPos(4, 0.45); table(x, z, a, 1.4, 0.7, { c: WOOD.dark }); B.push(x, 0, z, a); box(0, 0.79, 0, 0.9, 0.01, 0.5, 0xe8dcb8, PAT.NOISE); candle(0.5, 0.79, 0.1, { light: true }); B.pop(); }
        for (const k of [1, 6]) { const [x, z, a] = wallPos(k, 0.2); bookshelf(x, z, a, { w: 1.4, h: 1.6, n: 4 }); }
        chair(0.2, -0.2, -PI / 3, { cushion: 0x2a3a6a });
      }
    },
    exterior: (b) => {
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9, r = 7.2, sx = Math.sin(a) * r, sz = 1.5 + Math.cos(a) * r * 0.8; B.push(sx, gy(sx, sz), sz, 0);
        if (i !== 0) { box(0, 0, 0, 0.5, 1.0 + (i % 3) * 0.3, 0.4, 0x7a7f88, PAT.STONE, { ry: a }); box(0, 0.5, 0.21, 0.2, 0.3, 0.01, 0x8ab0ff, 0, { em: -2.2, occ: 0, ry: a }); colBox(0, 0, 0.5, 0.4, 0, 1.2, a); }
        B.pop(); }
      for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), r = rnd(5.5, 6.8), mx = Math.sin(a) * r, mz = Math.cos(a) * r; B.push(mx, gy(mx, mz), mz, 0);
        cyl(0, 0, 0, 0.03, 0.04, 0.2, 5, 0xe8e0d0); cyl(0, 0.18, 0, 0.0, 0.14, 0.1, 7, 0x7ad8ff, 0, { em: -2.5, occ: 0, sy: -1 }); sph(0, 0.2, 0, 0.12, 0x7ad8ff, 0, { det: 0, sy: 0.5, em: -2.5, occ: 0 }); B.pop(); }
      light(0, 0.6 + gy(0, 6.2), 6.2, { color: 0x7ad8ff, int: 2.5, range: 6, night: 1, glow: 0.4, b: null });
    },
  });
}
