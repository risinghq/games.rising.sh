function buildInn() {
  // ======================= THE GILDED GOOSE (inn, 2 floors) ===============
  V.inn = buildRect({
    id: 'inn', name: 'The Gilded Goose', sub: 'Tavern & lodging', x: -2, z: -21, rot: 0, w: 15, d: 10,
    levels: [0.2, 3.4], wallTop: 6.25, floorNames: ['Taproom', 'Guest rooms'], mapColor: 0xb4553a,
    style: { ext: 0xeadcbc, extPat: PAT.PLASTER, int: 0xd9c9a6, intPat: PAT.PLASTER, timber: 0x4a3020, plinth: { h: 0.75, c: 0x8b857a }, wainscot: 0x6e4a2e, trim: 0x4a3020, sill: 0x6e4a2e },
    styleUp: { ext: 0xf2e4c2, extPat: PAT.PLASTER, int: 0xe4d6b6, intPat: PAT.PLASTER, timber: 0x4a3020, trim: 0x4a3020 },
    open: {
      S: [[0, dr(-2.5, 1.3, { h: 2.3, color: 0x6b3a24 })], [0, wn(-5.6, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })], [0, wn(1.1, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })], [0, wn(4.8, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })],
        [1, wn(-5.0, { w: 0.9, h: 1.1, b: 0.9, flowers: true })], [1, wn(-0.6, { w: 0.9, h: 1.1, b: 0.9, flowers: true })], [1, wn(3.6, { w: 0.9, h: 1.1, b: 0.9, flowers: true })]],
      N: [[0, wn(3.0)], [0, wn(5.7, { w: 0.8 })], [1, wn(-4.9, { w: 0.9 })], [1, wn(-0.3, { w: 0.9 })], [1, wn(3.8, { w: 0.9 })]],
      E: [[0, wn(3.6, { w: 0.9 })], [0, wn(-3.6, { w: 0.9 })], [1, wn(3.3, { w: 0.9 })], [1, wn(-3.5, { w: 0.8 })]],
      W: [[0, wn(-3.3, { w: 0.9 })], [0, wn(3.3, { w: 0.9 })], [1, wn(-2.4, { w: 0.9 })]],
    },
    stairs: [{ from: 0, x: 6.45, z: 0, ry: 0, w: 1.2, len: 4.4, open: 'L', rails: [[5.72, -2.25, 5.72, 2.05], [5.72, -2.25, 7.2, -2.25]] }],
    cellar: { hole: [0.95, -4.72, 5.45, -3.32], rails: [[0.93, -3.28, 5.45, -3.28], [0.93, -4.7, 0.93, -3.28]] },
    parts: [
      { f: 1, a: [-7.2, 1.9], b: [5.6, 1.9], ops: [{ d: 2.7, w: 0.95 }, { d: 6.9, w: 0.95 }, { d: 10.8, w: 0.95 }] },
      { f: 1, a: [-2.6, 1.82], b: [-2.6, -4.7] },
      { f: 1, a: [2.0, 1.82], b: [2.0, -4.7] },
    ],
    roof: { type: 'gable', axis: 'x', pitch: 40, oh: 0.6, c: 0xb4553a, pat: PAT.TILE, timber: 0x4a3020, gableWindow: true },
    chimneys: [{ x: -6.85, z: 0.5, from: 5.8, top: 11.4, w: 1.0, d: 1.3 }],
    onWall: (b, k, f, g) => {
      if (k === 'S' && f === 0) {
        wallLantern(-3.55, 1.95, 0.15, 0, { int: 5 }); wallLantern(-1.45, 1.95, 0.15, 0, { int: 5 });
        // hanging sign perpendicular to the facade
        box(0.3, 2.95, 0.6, 0.07, 0.07, 1.0, MET.iron);
        box(0.3, 2.0, 0.85, 0.07, 0.85, 1.1, WOOD.dark, PAT.PLANK);
        box(0.3, 2.06, 0.85, 0.09, 0.73, 0.98, 0x2d4a3a, PAT.NOISE);
        sph(0.3, 2.45, 0.85, 0.27, MET.gold, PAT.METAL, { det: 1, sx: 0.5, sz: 1.2 });
        sph(0.3, 2.68, 1.12, 0.1, MET.gold, PAT.METAL, { det: 1, sx: 0.5 });
        cyl(0.3, 2.62, 1.2, 0.0, 0.04, 0.12, 4, 0xe08a2a, 0, { rx: PI / 2 });
      }
    },
    furnish: (b, f) => {
      if (f === 0) {
        fireplace(-6.75, 0.5, PI / 2, { w: 2.3, ch: 3.2, int: 10, pot: true, kf: 'hearth_inn', label: "the Goose's hearth", memory: 'inn' });
        painting(-7.13, 2.3, 0.5, PI / 2, 1.2, 0.7, 1);
        rug(-5.35, 0.5, PI / 2, 2.6, 1.7, 0x8a2f2a);
        armchair(-4.75, 1.1, -PI / 2 - 0.3, 0x7a2f2a);
        armchair(-4.75, -0.3, -PI / 2 + 0.3, 0x3a5a6a);
        counter(-3.6, -2.9, 0, 4.8);
        for (let i = 0; i < 4; i++) mug(-5.4 + i * 1.2, 1.05, -2.85);
        candle(-2.2, 1.05, -2.8, { light: true, int: 1.6 });
        kegRack(-5.6, -4.35, 0, 3);
        wallShelf(-2.6, 1.45, -4.55, 0, 2.6, 'bottles'); wallShelf(-2.6, 2.0, -4.55, 0, 2.6, 'mugs');
        barrel(-1.5, -4.2); barrel(-0.8, -4.25, { h: 0.7, r: 0.26 });
        painting(-3.9, 2.45, -4.66, 0, 1.1, 0.6, 0);
        roundTable(-2.9, 1.5, 0.66);
        for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; stool(-2.9 + Math.cos(a) * 0.98, 1.5 + Math.sin(a) * 0.98); }
        candle(-2.9, 0.76, 1.5, { light: true }); mug(-2.6, 0.76, 1.3); mug(-3.2, 0.76, 1.75); plate(-2.8, 0.76, 1.85, 'bread');
        table(1.3, 1.45, 0, 2.5, 0.9, { cloth: 0xc9b98a });
        bench(1.3, 0.65, 0, 2.3); bench(1.3, 2.25, PI, 2.3);
        candle(1.3, 0.79, 1.45, { light: true }); plate(0.5, 0.79, 1.3, 'pie'); plate(2.1, 0.79, 1.6, 'apple'); mug(0.9, 0.79, 1.7); mug(1.8, 0.79, 1.2);
        roundTable(2.9, -1.55, 0.6);
        chair(2.9, -2.5, 0); chair(1.95, -1.35, PI / 2); chair(3.85, -1.25, -PI / 2);
        candle(2.9, 0.76, -1.55, { light: true }); mug(3.1, 0.76, -1.35);
        chandelier(-0.2, 2.72, 0.3, 0.7, 6, { int: 7 });
        banner(2.6, 1.3, -4.66, 0, 0.9, 1.6, 0x2e4a7a);
        barrel(-6.5, 4.1); barrel(-6.6, 3.3, { h: 0.7, r: 0.26 }); crate(-5.8, 4.2, 0.3, 0.55);
        plantPot(-0.6, 4.25); plantPot(4.4, 4.2);
        wallShelf(4.2, 1.6, 4.55, PI, 1.4, 'mixed');
      } else {
        rug(-0.5, 3.35, 0, 11.0, 1.0, 0x6a2a4a);
        bench(-5.6, 4.32, PI, 1.4, { back: true });
        plantPot(4.9, 4.25);
        wallLantern(-2.1, 1.75, 1.98, 0, { night: 0, int: 3, range: 6 });
        wallLantern(1.4, 1.75, 1.98, 0, { night: 0, int: 3, range: 6 });
        painting(-2.0, 1.3, 4.66, PI, 0.8, 0.55, 2);
        // room 1
        box(-6.85, 0, 0.5, 0.7, 2.85, 1.3, 0x8e877c, PAT.STONE);
        { B.push(-6.32, 0, 0.5, PI / 2);   // a little iron grate against the chimney breast, gone cold
          box(0, 0, 0, 0.8, 0.12, 0.42, MET.iron, PAT.METAL);
          for (let i = 0; i < 5; i++) box(-0.32 + i * 0.16, 0.12, 0.2, 0.03, 0.34, 0.03, MET.iron, PAT.METAL);
          box(0, 0.44, 0.2, 0.7, 0.04, 0.04, MET.iron, PAT.METAL);
          fire(0, 0.12, 0, 0.5, { kf: 'grate_basil', lit: false, int: 5, range: 6, label: 'Sir Basil\u2019s grate' });
          colBox(0, 0, 0.85, 0.5, 0, 0.6);
          B.pop(); }
        bed(-5.3, -3.55, 0, { blanket: 0x7a2a3a });
        nightstand(-4.2, -4.4, 0, { light: true });
        wardrobe(-3.35, -4.35, 0);
        chest(-5.3, -1.95, 0);
        rug(-4.9, -0.75, 0, 2.2, 1.5, 0x3a5a7a);
        // room 2
        bed(-1.55, -3.55, 0, { w: 0.95, blanket: 0x3a6a4a });
        bed(0.95, -3.55, 0, { w: 0.95, blanket: 0x7a6a2a });
        nightstand(-0.3, -4.4, 0, { light: true });
        dresser(-0.3, 1.45, PI);
        rug(-0.3, -1.2, 0, 2.6, 1.4, 0x7a4a2a);
        // room 3
        bed(3.3, -3.55, 0, { blanket: 0x2a3a6a });
        table(3.1, 0.95, 0, 1.1, 0.6); chair(3.1, 0.4, 0); candle(3.4, 0.78, 1.05, { light: true });
        box(3.0, 0.78, 0.95, 0.3, 0.02, 0.22, 0xefe4c8, 0);
        B.push(6.4, 0, -3.55, 0);
        lathe(0, 0, 0, [[0.001, 0], [0.55, 0], [0.62, 0.55], [0.6, 0.58], [0.001, 0.58]], 14, WOOD.mid, PAT.BARK);
        cyl(0, 0.48, 0, 0.56, 0.56, 0.02, 14, 0x8ab8c8, 0);
        for (const t of [0.12, 0.42]) cyl(0, t, 0, 0.6, 0.6, 0.04, 14, MET.iron, PAT.METAL);
        colCirc(0, 0, 0.62, 0, 0.6);
        B.pop();
      }
    },
    exterior: (b) => {
      bench(3.0, 5.65, 0, 1.8); bench(-6.2, 5.65, 0, 1.6);
      barrel(6.7, 5.6); barrel(7.25, 5.0, { h: 0.7, r: 0.26 }); crate(6.0, 5.75, 0.4, 0.5);
      plantPot(-3.8, 5.55); plantPot(-1.2, 5.55);
      cart(10.6, 1.5, 0.2);
      hayBale(9.9, -2.4, 0.3); jackOLantern(9.6, -1.6, 0.26, 0.4, 0.5);
    },
  });
}
