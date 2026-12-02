
// ---- the Barrow Downs --------------------------------------------------------------------------------------------
function buildDowns() {
  B.ground = 0;
  const C = REG.circle, cy = terrainH(C.x, C.z);
  SITES.circle = { x: C.x, z: C.z, y: cy, stones: [] };
  // the Kindling Stones: seven stones, a brazier at each foot, an altar in the middle
  for (let k = 0; k < 7; k++) {
    const a = -PI / 2 + (k / 7) * TAU, sx = C.x + Math.cos(a) * 8.2, sz = C.z + Math.sin(a) * 8.2;
    B.reset(); B.to(OUT); B.occ = 1;
    standingStone(sx, sz, rnd(2.3, 2.9), { ry: -a + PI / 2, w: 1.0, c: 0x9a988e, ...(k === 2 ? { rune: 0xffd070, runePat: 100, runeEm: 1.2 } : {}) });   // the sun-stone's mark shows only to candle-light
    const bx = C.x + Math.cos(a) * 6.6, bz = C.z + Math.sin(a) * 6.6;
    B.reset(); B.to(OUT);
    const f = brazier(bx, bz, { id: 'stone' + k, kind: 'ghost', label: 'a stone brazier', h: 0.8, s: 0.6 });
    SITES.circle.stones.push({ k, a, x: sx, z: sz, fire: f });
  }
  B.reset(); B.to(OUT); B.occ = 1;
  B.push(C.x, cy, C.z, 0.3);
  for (const s of [-1, 1]) box(s * 0.75, -0.2, 0, 0.42, 1.1, 0.8, 0x8a887e, PAT.STONE);
  box(0, 0.85, 0, 2.3, 0.3, 1.25, 0x9a988e, PAT.STONE);
  box(0, 1.15, 0, 0.9, 0.012, 0.6, 0xd8c890, 0, { em: -0.5, occ: 0 });   // something carved in the capstone
  B.pop();
  addColW(C.x, C.z, 1.2, 0.65, Math.cos(-0.3), Math.sin(-0.3), cy - 0.5, cy + 1.2);
  SITES.altar = { x: C.x, z: C.z, y: cy + 1.15 };
  NO_GRASS.push({ x: C.x, z: C.z, r: 3 });
  FAR_KEEP.push({ x: C.x, z: C.z, r: 11 });
  // the founders' barrow: a passage of standing stones into the mound's eastern side
  { const bx = SITES.barrowDoor.x, bz = SITES.barrowDoor.z, y = SITES.barrowDoor.y;
    B.reset(); B.to(OUT); B.occ = 1;
    for (const s of [-1, 1]) {
      sph(bx + 0.2, y + 1.0, bz + s * 1.55, 0.6, vary(0x8a887e, 0.06), PAT.ROCK, { det: 1, jit: 0.15, sx: 0.8, sy: 2.0, sz: 0.55, occ: 1 });
      addCircW(bx + 0.2, bz + s * 1.55, 0.5, y - 1, y + 3);
      for (let i = 1; i < 4; i++) sph(bx - i * 1.1, y + 0.6 + i * 0.25, bz + s * 1.7, 0.5, vary(0x7f7d74, 0.06), PAT.ROCK, { det: 1, jit: 0.2, sy: 1.2, occ: 1 });
    }
    sph(bx + 0.1, y + 2.35, bz, 0.6, 0x8e8c82, PAT.ROCK, { det: 1, jit: 0.12, sx: 1.0, sy: 0.38, sz: 3.2, occ: 1 });
    for (let i = 0; i < 9; i++) { const a = PI / 2 + (i - 4) * 0.17, r = 12.4; standingStone(SITES.barrowMound.x + Math.cos(a) * r * 0.85, SITES.barrowMound.z + Math.sin(a) * r, rnd(0.7, 1.1), { w: 0.6 }); }   // kerbstones
    // a dark curtain inside the doorway
    { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d')!, img = g.createImageData(32, 32);
      for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const u = (i + 0.5) / 32, v = 1 - (j + 0.5) / 32, a = sstep(0, 0.25, u) * sstep(0, 0.25, 1 - u) * sstep(0, 0.3, 1 - v); const o = (j * 32 + i) * 4; img.data[o] = 3; img.data[o + 1] = 2; img.data[o + 2] = 2; img.data[o + 3] = 255 * a; }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }));
      m.position.set(bx - 1.3, y + 1.05, bz); m.rotation.y = PI / 2; m.renderOrder = 2; scene.add(m); SITES.barrowCurtain = m; }
    NO_GRASS.push({ x: bx, z: bz, r: 2.5 });
    FAR_KEEP.push({ x: SITES.barrowMound.x, z: SITES.barrowMound.z, r: 12 });
  }
  // the lesser barrows, sealed with slabs
  B.reset(); B.to(OUT); B.occ = 1;
  for (const [bx, bz, br] of BARROWS.slice(1)) {
    const a = rnd(0, TAU), x = bx + Math.cos(a) * br * 0.95, z = bz + Math.sin(a) * br * 0.95, y = terrainH(x, z);
    B.push(x, y - 0.3, z, -a + PI / 2);
    box(0, 0, 0, 1.3, 1.5, 0.3, 0x8a887e, PAT.STONE); for (const s of [-1, 1]) box(s * 0.85, 0, -0.2, 0.4, 1.8, 0.5, 0x7f7d74, PAT.STONE); box(0, 1.5, -0.2, 2.1, 0.35, 0.6, 0x8e8c82, PAT.STONE);
    B.pop();
    addCircW(x, z, 0.9, y - 0.5, y + 1.8);
    FAR_KEEP.push({ x: bx, z: bz, r: br + 1 });
  }
  // Orrin's camp, three nights cold
  { const x = -99.5, z = -49.5, y = terrainH(x, z);
    SITES.camp = { x, z, y };
    B.reset(); B.to(OUT); B.occ = 0; B.ground = 0;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; sph(x + Math.cos(a) * 0.55, y + 0.05, z + Math.sin(a) * 0.55, 0.15, vary(0x7a746a, 0.1), PAT.STONE, { det: 0, sy: 0.7 }); }
    B.push(x, y, z, 0); const f = fire(0, 0.02, 0, 0.8, { kf: 'camp_orrin', lit: false, kind: 'hearth', label: "Orrin's campfire" })!; B.pop(); f.memory = 'camp';
    rug(x + 1.8, z + 0.6, 0.4, 1.9, 0.8, 0x3a2a5a); box(x + 1.1, y + 0.02, z + 0.3, 0.42, 0.14, 0.6, 0xd8ccb0, PAT.NOISE, { ry: 0.4 });
    B.push(x - 1.5, y, z + 0.9, 0.8); box(0, 0, 0, 0.5, 0.35, 0.3, 0x5a3a24, PAT.NOISE); box(0, 0.35, 0, 0.52, 0.06, 0.32, 0x4a2a1a); box(0.4, 0, 0.2, 0.3, 0.06, 0.22, 0x6a2a2a, PAT.NOISE, { ry: 0.5 }); box(0.45, 0.06, 0.25, 0.28, 0.02, 0.2, 0xefe4c8, 0, { ry: 0.5 }); B.pop();
    B.push(x + 0.9, y, z - 1.0, 0); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; box(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, 0.04, 1.1, 0.04, WOOD.dark, 0, { rz: Math.cos(a) * 0.25, rx: -Math.sin(a) * 0.25 }); } lathe(0, 0.45, 0, [[0.001, 0], [0.16, 0.02], [0.2, 0.15], [0.18, 0.26]], 9, MET.iron, PAT.METAL); B.pop();
    B.ground = -1;
    FAR_KEEP.push({ x, z, r: 3 });
  }
  // hawthorns bent by the wind, old stones on the skyline, gorse in the hollows
  for (let i = 0; i < 2400; i++) {
    const x = rnd(-170, -62), z = rnd(-105, 22), w = wDowns(x, z);
    if (w < 0.3 || !inWorld(x, z) || !farOk(x, z, 2)) continue;
    const k = R();
    if (k < 0.022) plant('hawthorn', x, z, rnd(0.8, 1.25), { ry: rnd(-0.4, 0.4) + 2.4 });
    else if (k < 0.03) plant('oak', x, z, rnd(0.9, 1.2));
    else if (k < 0.05) plant('gorse', x, z, rnd(0.8, 1.2), { col: false });
    else if (k < 0.058) plant('stone', x, z, rnd(0.5, 1.2), { v: 3 });
    else if (k < 0.0605) { B.reset(); B.to(OUT); B.occ = 1; standingStone(x, z, rnd(1.6, 2.6), { w: rnd(0.6, 0.9) }); }
  }
  wayfirePillar('wf_downs', -86.5, -13, 'The Downs road');
  SITES.downsSheep = [-128, -20, -100, 4];
  B.ground = -1;
}
