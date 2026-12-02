// ---- the build ---------------------------------------------------------------------------------
function buildUnderground() {
  UGMAT = worldMat({ ug: true, rough: 0.92 });
  const I = V.inn, T = V.tower, F = MOUTH.F;
  const P = I.s.y!, CY = P + I.levels[0] - 3.3, CC = P + I.levels[0] - 0.3;     // cellar floor / underside of the taproom
  const PT = T.s.y!, VY = PT + T.levels[0] - 3.3, VC = PT + T.levels[0] - 0.3;  // undercroft floor / ceiling
  const DY = Math.round(((CY + VY) / 2) * 20) / 20;                            // the smugglers' den
  const wI = (x: number, z: number): RegionPoint => I.local(x, z), wT = (x: number, z: number): RegionPoint => T.local(x, z);
  Object.assign(UGP, { CY, VY, DY, F });

  // ---- the Gilded Goose's cellar ----
  const cellarPts = ([[-6.6, -4.72], [6.6, -4.72], [6.6, 4.1], [-6.6, 4.1]] as RegionPoint[]).map(p => wI(p[0], p[1]));
  ugRegion({ pts: cellarPts, y: CY, h: 3.2, ceil: CC, style: UGS.masonry, zone: 'cellar', lift: 0.01 });
  ugRegion({ pts: ([[0.95, -4.72], [5.45, -4.72], [5.45, -3.32], [0.95, -3.32]] as RegionPoint[]).map(p => wI(p[0], p[1])), y: CY, wall: false, floor: false, walk: false, zone: 'cellar', maxY: P + I.levels[0] - 1.25, portal: false });
  UGZ.cellar.stairTop = wI(6.2, -4.0);

  // ---- Orrin's undercroft (same octagon as the tower) ----
  const octR = (4.6 * Math.cos(PI / 8) - 0.38) / Math.cos(PI / 8);
  const octPts: RegionPoint[] = []; for (let k = 0; k < 8; k++) { const a = PI / 8 + k * PI / 4; octPts.push(wT(Math.sin(a) * octR, Math.cos(a) * octR)); }
  ugRegion({ pts: octPts, y: VY, h: 3.2, ceil: VC, style: UGS.arcane, zone: 'vault', lift: 0.01 });
  ugRegion({ pts: ([[-3.15, -2.25], [-1.95, -2.25], [-1.95, 2.25], [-3.15, 2.25]] as RegionPoint[]).map(p => wT(p[0], p[1])), y: VY, wall: false, floor: false, walk: false, zone: 'vault', maxY: PT + T.levels[0] - 1.25, portal: false });

  // ---- the smugglers' den and its three tunnels ----
  const den: RegionPoint = [-17.4, -26.0];
  ugRect(den[0], den[1], 6.4, 5.2, { y: DY, h: 2.9, style: UGS.earth, zone: 'den', lift: 0.01 });
  const cDoor = wI(-6.0, 0), vDoor = wT(3.5, 0);
  ugCorridor([cDoor, wI(-10.2, 0), [-12.4, -23.8], [den[0] + 2.4, den[1] + 1.0]], [CY, CY + 0.08, lerp(CY, DY, 0.6), DY], 2.5, { h: 2.6, style: UGS.earth, zone: 'tunnels', onWall: tunnelDress });
  ugCorridor([[den[0] - 2.6, den[1] - 0.8], [-22.4, -29.2], [vDoor[0] + 1.2, vDoor[1]], vDoor], [DY, lerp(DY, VY, 0.45), VY, VY], 2.5, { h: 2.6, style: UGS.earth, zone: 'tunnels', onWall: tunnelDress });
  // north: under the hill, then up a rough stair into the troll's cave
  const cA: RegionPoint = [den[0] + 0.2, den[1] - 2.2], cB: RegionPoint = [-17.6, -36.5], cC: RegionPoint = [-16.8, -44.6], cD: RegionPoint = [-16.22, -47.9], cE: RegionPoint = [-14.65, -52.0], cF: RegionPoint = [-12.9, -55.6];
  const yC = [DY, DY + 0.35, DY + 0.75, DY + 1.0, F, F];
  ugCorridor([cA, cB, cC, cD, cE, cF], yC, 2.4, { h: 2.6, style: UGS.earth, zone: 'tunnels', stairs: [3], onWall: tunnelDress });
  UGP.collapse = [-17.2, -40.4];

  // ---- the troll's cave ----
  const cavern: RegionPoint[] = [[-14.6, -53.6], [-9.6, -52.6], [-4.0, -52.8], [0.4, -54.8], [2.1, -59.4], [1.0, -64.4], [-3.0, -67.4], [-9.0, -68.4], [-14.4, -66.4], [-16.9, -62.0], [-16.9, -57.6]];
  ugRegion({ pts: cavern, y: F, h: 4.6, style: UGS.rock, zone: 'cave', lift: 0.012, onWall: caveDress, T: 0.75 });
  const mz = MOUTH.z;
  ugSeg([MOUTH.x, mz + 1.7], [MOUTH.x, mz + 0.1], 3.6, F, F, { h: 3.8, style: UGS.rock, zone: null, openAt: [[MOUTH.x, mz + 1.7]], onWall: caveDress, T: 0.65, lift: -0.004, floorC: 0x4e4740 });
  ugCorridor([[MOUTH.x, mz + 0.1], [MOUTH.x, mz - 3.6], [MOUTH.x + 0.9, -53.4]], [F, F, F], 3.6, { h: 3.8, style: UGS.rock, zone: 'cave', onWall: caveDress, T: 0.65 });
  UGP.mouthIn = [MOUTH.x, mz - 1.5];
  // the hillside over the cave stays solid underfoot; only the way in at the mouth is open
  for (const r of UGR) if (r.zone === 'cave' || r.zone === null) addCarve(r.pts, { maxY: F + 0.35 });
  cryptRegions();

  // ---- geometry ----
  for (const r of UGR) {
    if (r.stairs) ugSteps(r);
    else if (r.floor) ugFloor(r);
    ugWalkables(r);
  }
  ugBuildWalls();
  dressCellar(I, P, CY, CC);
  dressVault(T, PT, VY);
  dressTunnels(den, DY, cA, cB, cC);
  dressCave(F);
  dressCrypt();
  // meshes
  for (const [z, bt] of entriesOf(UGB)) {
    if (!bt.count) continue;
    const m = new THREE.Mesh(bt.toGeometry(), UGMAT!);
    m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    m.userData.ug = z; m.visible = false;
    scene.add(m); UGM.push(m);
  }
  for (const k in UGB) delete UGB[k];
  if (UGP.pool) {   // a still pool in the cave, with the same water as the river
    const g = new THREE.CircleGeometry(1.5, 20).rotateX(-PI / 2); g.scale(1, 1, 0.78);
    const w = new THREE.Mesh(g, makeWater(0.7, true)); w.position.set(UGP.pool.x, UGP.pool.y, UGP.pool.z); w.renderOrder = 1;
    w.userData.ug = 'cave'; w.visible = false; scene.add(w); UGM.push(w);
  }
  ugCheckDepth();
}

// ---- the founders' barrow: a stair down under the mound, two niches of bones, Ada's chamber ----------------
function cryptRegions() {
  const D = SITES.barrowDoor; if (!D) return;
  const y0 = D.y - 0.05, yL = y0 - 1.3, dx = D.x, dz = D.z;
  UGP.crypt = { y0, yL, dx, dz };
  // the doorway between the standing stones, still open to the sky
  ugSeg([dx + 1.2, dz], [dx - 1.2, dz], 2.4, y0, y0, { h: 2.9, style: UGS.crypt, zone: null, batch: 'crypt', openAt: [[dx + 1.2, dz]], T: 0.5, lift: -0.004 });
  // the passage: a short stair down, then level under the mound
  ugCorridor([[dx - 1.2, dz], [dx - 3.4, dz], [dx - 7.7, dz]], [y0, yL, yL], 2.3, { h: 2.7, style: UGS.crypt, zone: 'crypt', stairs: [0] });
  ugRect(dx - 5.0, dz - 2.25, 1.7, 2.3, { y: yL, h: 2.4, style: UGS.crypt, zone: 'crypt', lift: 0.008 });
  ugRect(dx - 5.0, dz + 2.25, 1.7, 2.3, { y: yL, h: 2.4, style: UGS.crypt, zone: 'crypt', lift: 0.008 });
  // the founders' chamber
  const cx = dx - 10.9, R0 = 3.6, pts: RegionPoint[] = [];
  for (let k = 0; k < 8; k++) { const a = PI / 8 + k * PI / 4; pts.push([cx + Math.cos(a) * R0, dz + Math.sin(a) * R0]); }
  ugRegion({ pts, y: yL, h: 3.1, style: UGS.crypt, zone: 'crypt', lift: 0.012 });
  UGP.cryptC = { x: cx, z: dz, y: yL };
  // sealed until the stones open the door, and never a hole in the mound for anyone walking on top of it
  for (const r of UGR) if (r.zone === 'crypt' || r.batch === 'crypt') addCarve(r.pts, { maxY: y0 + 0.35, when: () => !!G.flags.slabOpen });
}
function ghostSconce(id: string, x: number, y: number, z: number, ry: number) {
  B.push(x, y, z, ry);
  box(0, -0.2, 0.03, 0.12, 0.42, 0.06, MET.iron, PAT.METAL);
  B.push(0, 0.05, 0.14, 0); lathe(0, 0, 0, [[0.001, 0], [0.06, 0.0], [0.12, 0.1], [0.11, 0.13], [0.001, 0.06]], 8, MET.iron, PAT.METAL); B.pop();
  const p = B.wp(0, 0.18, 0.14);
  B.pop();
  return kfire(id, 'ghost', p.x, p.y, p.z, { s: 0.42, lit: true, ug: true, zone: 'crypt', int: 3.2, range: 7, label: 'a ghost-light' });
}
function dressCrypt() {
  const D = SITES.barrowDoor; if (!D || !UGP.crypt) return;
  const { yL } = UGP.crypt, dx = D.x, dz = D.z, C = UGP.cryptC;
  ugIn('crypt', () => {
    B.reset(); B.to(ugBatch('crypt')); B.occ = 0;
    // lintel stones over the inner end of the doorway
    box(dx - 1.25, D.y + 2.35, dz, 0.6, 0.5, 3.0, 0x8a887e, PAT.STONE);
    // ghost-lights down the passage
    ghostSconce('crypt0', dx - 3.9, yL + 1.7, dz - 1.12, 0);
    ghostSconce('crypt1', dx - 6.4, yL + 1.7, dz + 1.12, PI);
    B.push(0, yL, 0, 0);   // everything below is relative to the crypt floor
    // the niches: shelves of bones and the founders' urns
    for (const sd of [-1, 1]) {
      const nz = dz + sd * 3.25;
      for (const hy of [0.45, 1.25]) {
        box(dx - 5.0, hy, nz, 1.5, 0.08, 0.5, 0x8a887e, PAT.STONE);
        for (let i = 0; i < 3; i++) { const x = dx - 5.55 + i * 0.55; if (R() < 0.5) skull(x, hy + 0.04, nz, sd > 0 ? PI : 0, 1.1); else lathe(x, hy + 0.04, nz, [[0.001, 0], [0.1, 0], [0.14, 0.12], [0.1, 0.26], [0.07, 0.3], [0.001, 0.3]], 9, pick([0x8a6a4a, 0x6a5a4a, 0x9a8a6a]), PAT.NOISE); }
      }
      bones(dx - 5.0, dz + sd * 2.6, 5, 0.9);
    }
    // the chamber: four squat pillars, the names of the founders, and Ada's tomb
    for (const [ox, oz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      box(C.x + ox, 0, C.z + oz, 0.62, 3.1, 0.62, 0x8e8c80, PAT.STONE, { occ: 1 });
      box(C.x + ox, 2.75, C.z + oz, 0.84, 0.3, 0.84, 0x7e7c70, PAT.STONE);
      colBox(C.x + ox, C.z + oz, 0.66, 0.66, -0.2, 3);
    }
    for (let k = 0; k < 7; k++) { const a = PI * 0.62 + (k / 6) * PI * 0.76, r = 3.35; box(C.x + Math.cos(a) * r, 1.5, C.z + Math.sin(a) * r, 0.5, 0.16, 0.03, 0xd8d0b0, 0, { ry: -a + PI / 2, em: -0.8, occ: 0 }); }
    // Ada's tomb: a stone chest, her effigy holding a lantern to her breast
    box(C.x, 0, C.z, 2.3, 0.85, 1.05, 0xa09e90, PAT.STONE);
    box(C.x, 0.85, C.z, 2.45, 0.1, 1.15, 0x8e8c80, PAT.STONE);
    box(C.x - 0.1, 0.95, C.z, 1.6, 0.18, 0.5, 0xb0ae9e, PAT.STONE);
    ball(C.x + 0.85, 1.08, C.z, 0.16, 0xb0ae9e, PAT.STONE);
    for (const sd of [-1, 1]) box(C.x - 0.6, 0.98, C.z + sd * 0.12, 0.9, 0.06, 0.1, 0xb0ae9e, PAT.STONE);
    box(C.x + 0.25, 1.13, C.z, 0.18, 0.2, 0.18, 0xc0b89a, PAT.STONE);
    colBox(C.x, C.z, 2.5, 1.2, -0.2, 1.2);
    for (const [ox, oz] of [[-1.35, -0.7], [-1.35, 0.7], [1.35, -0.7], [1.35, 0.7]]) { cyl(C.x + ox, 0, C.z + oz, 0.07, 0.09, 0.85, 6, 0x8a887e, PAT.STONE); cyl(C.x + ox, 0.85, C.z + oz, 0.03, 0.035, 0.18, 6, 0xf1e4c0); }
    rubble(C.x - 2.6, C.z + 2.4, 6, 0.5, 0x7a786c); rubble(C.x + 1.2, C.z - 2.9, 5, 0.4, 0x7a786c);
    B.pop();
    { const p = B.wp(C.x - 1.62, yL + 0.55, C.z); kfire('ada', 'ghost', p.x, p.y, p.z, { s: 0.6, lit: false, ug: true, zone: 'crypt', int: 4, range: 8, label: 'the founders’ candles', locked: 'slabOpen' }); }
    UGP.adaTomb = { x: C.x, z: C.z, y: yL };
    light(C.x, yL + 2.6, C.z, { color: 0x8ab0d8, int: 1.2, range: 7, flick: 0.03, glow: 0, prio: 0 });
    cobweb(dx - 7.4, yL + 2.5, dz - 1.1, -PI / 4, 0.8);
  });
  // a wall that was never there: built the same as the passage walls, it melts under Reveal
  { const x = dx - 6.95, b = new Batch(true);
    withLocal(() => { B.to(b); B.occ = 0; box(x, yL - 0.05, dz, 0.55, 2.75, 2.5, 0x9a988a, 200 + PAT.STONE); for (let i = 0; i < 5; i++) box(x + 0.29, yL + 0.3 + i * 0.5, dz + rnd(-0.8, 0.8), 0.02, 0.06, rnd(0.3, 0.8), 0x7a786c, 200, { occ: 0 }); });
    const m = new THREE.Mesh(b.toGeometry(), UGMAT!); m.matrixAutoUpdate = false; m.userData.ug = 'crypt'; m.visible = false; scene.add(m); UGM.push(m);
    const col = addColW(x, dz, 0.3, 1.25, 1, 0, yL - 0.5, yL + 2.7, 'ug');
    UGP.cryptWall = { x, z: dz, y: yL, mesh: m, col };
  }
}

// walls dressed as they're raised
function tunnelDress(r: RegionUnderRegion, a: RegionPoint, b: RegionPoint, nix: number, niz: number, ya: number, yb: number) {
  if (r.stairs) return;
  timberFrame(a, b, nix, niz, ya, yb, Math.min(r.h, 2.5), 3.2);
}
function caveDress(r: RegionUnderRegion, a: RegionPoint, b: RegionPoint, nix: number, niz: number, ya: number, yb: number) {
  // lumpy rock against the wall so the cave never reads as a box
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.1));
  for (let i = 0; i < n; i++) {
    const t = (i + rnd(0.2, 0.8)) / n, x = lerp(a[0], b[0], t) + nix * rnd(0.05, 0.3), z = lerp(a[1], b[1], t) + niz * rnd(0.05, 0.3), y = lerp(ya, yb, t);
    const s = rnd(0.55, 1.1), hh = rnd(0.5, 1.0) * r.h;
    B.ud = { fy: y, ax: 0, az: 0, nx: nix, nz: niz, k: 1 };
    sph(x - nix * s * 0.45, y - 0.2, z - niz * s * 0.45, s, vary(0x857d72, 0.12), PAT.ROCK, { det: 1, jit: 0.3, sy: hh / s * 0.62, ry: rnd(0, TAU), occ: 0 });
    B.ud = UD0;
  }
}

// does any underground wall poke out of the hillside? (logged for testing)
function ugCheckDepth() {
  const bad = [];
  for (const r of UGR) {
    if (!r.wall || r.zone === null) continue;
    for (const p of r.pts) {
      const top = Math.min(ugFloorAt(r, p[0], p[1]) + r.h, r.ceil), th = terrainH(p[0], p[1]);
      if (top > th - 0.15 && !inCarve(p[0], p[1], undefined, true) && !inMouth(p[0], p[1])) {
        let inB = false; for (const b of BUILDINGS) if (b.footprint && pip(b.footprint, p[0], p[1])) inB = true;
        if (!inB) bad.push(`${r.zone}@${p[0].toFixed(1)},${p[1].toFixed(1)} top ${top.toFixed(2)} ground ${th.toFixed(2)}`);
      }
    }
  }
  if (bad.length) console.warn('underground pokes out:', bad.slice(0, 12).join(' | '));
  UGP.depthIssues = bad.length;
}
