const charMat: THREE.Material = worldMat({ rough: 0.78 });                // villagers: sliced away with the surface
const charMatFree: THREE.Material = worldMat({ rough: 0.78, layer: 0 });   // the party and the folk who live underground
let PART_MAT: THREE.Material = charMat;
const CHARS: ActorEntity[] = [];
const ANIMALS: ActorAnimal[] = [];

function partMesh(fn: () => void, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const b = new Batch();
  withLocal(() => { B.to(b); B.occ = 0; fn(); B.occ = 1; });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (b.count) {
    const m = new THREE.Mesh(b.toGeometry(), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  parent.add(g);
  return g;
}

// look: { skin, hair, hairStyle, beard, shirt, pants, boots, belt, cloak, hood, hat, hatC, apron, dress, build, item, itemL, back }
function makeHumanoid(look: ActorLook = {}): ActorRig {
  const L: ActorLookFull = Object.assign({ skin: 0xe0b08a, hair: 0x4a2e1e, hairStyle: 'short', shirt: 0x6a4a3a, pants: 0x4a3a2e, boots: 0x3a2a1e, belt: 0x2a1e14, build: 'normal' }, look) as ActorLookFull;
  const k: number[] = ({ normal: [1, 1, 1], stout: [1, 1.18, 0.96], slim: [1, 0.9, 1.04], child: [0.66, 0.92, 0.95], dwarf: [0.74, 1.32, 0.8], tall: [1.08, 0.95, 1.06] } as Record<string, number[]>)[L.build];
  const S = k[0], W = k[1], LG = k[2];
  const legH = 0.8 * S * LG, thigh = legH * 0.5, torsoH = 0.6 * S * (L.build === 'dwarf' ? 1.1 : 1), tw = 0.4 * S * W, td = 0.25 * S * W, hr = (L.build === 'child' ? 0.18 : 0.158) * (L.build === 'child' ? 1 : S) * (L.build === 'dwarf' ? 1.22 : 1);
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = legH; root.add(hips);
  const c = {} as ActorRig;
  // body (torso, head, hair, hat, beard, cloak...)
  c.body = partMesh(() => {
    const shirt = L.shirt;
    box(0, 0, 0, tw * 0.92, torsoH * 0.45, td, L.dress ?? L.pants, PAT.NOISE);
    box(0, torsoH * 0.38, 0, tw, torsoH * 0.62, td * 1.05, shirt, PAT.NOISE, { ao: 0.15 });
    box(0, torsoH * 0.32, 0, tw * 0.96, 0.07, td * 1.1, L.belt, 0);
    box(0, torsoH * 0.33, td * 0.56, 0.06, 0.05, 0.02, MET.brass, PAT.METAL);
    if (L.apron) box(0, -torsoH * 0.6, td * 0.55, tw * 0.75, torsoH * 1.15, 0.02, L.apron, PAT.NOISE);
    if (L.dress) lathe(0, -legH * 0.8, 0, [[tw * 0.82, 0], [tw * 0.62, legH * 0.55], [tw * 0.5, legH * 0.8 + 0.02], [0.001, legH * 0.8 + 0.02]], 9, L.dress, PAT.NOISE);
    if (L.mail) box(0, torsoH * 0.05, 0, tw * 1.04, torsoH * 0.55, td * 1.08, MET.steel, PAT.METAL);
    // neck & head
    cyl(0, torsoH, 0, 0.05 * S, 0.06 * S, 0.07, 6, L.skin, 0);
    const hy = torsoH + 0.06 + hr;
    ball(0, hy - hr, 0, hr, L.skin, 0, { sy: 1.08, ws: 12, hs: 9 });
    for (const s of [-1, 1]) {
      ball(s * hr * 0.36, hy + hr * 0.08, hr * 0.9, hr * 0.13, 0x1e1612, 0, { ws: 6, hs: 4 });
      box(s * hr * 0.36, hy + hr * 0.3, hr * 0.92, hr * 0.32, 0.018, 0.02, L.brow ?? L.hair, 0);
      ball(s * hr * 0.98, hy - hr * 0.05, 0, hr * 0.18, L.skin, 0, { ws: 6, hs: 4, sx: 0.5 });
    }
    cone(0, hy - hr * 0.25, hr * 0.98, hr * 0.13, hr * 0.32, 5, shade(L.skin, 0.92), 0, { rx: PI / 2 });
    box(0, hy - hr * 0.48, hr * 0.9, hr * 0.38, 0.02, 0.02, 0x8a4a3a, 0);
    // hair
    const hc = L.hair;
    if (L.hairStyle !== 'bald') {
      ball(0, hy - hr + hr * 0.12, -hr * 0.06, hr * 1.06, hc, PAT.NOISE, { sy: 1.02, ws: 12, hs: 8 });
      box(0, hy + hr * 0.15, hr * 0.55, hr * 1.7, hr * 0.42, hr * 0.5, hc, PAT.NOISE, { rx: -0.25 });
    }
    if (L.hairStyle === 'long') box(0, hy - hr * 2.4, -hr * 0.45, hr * 1.9, hr * 2.2, hr * 0.9, hc, PAT.NOISE);
    if (L.hairStyle === 'bun') ball(0, hy + hr * 0.75, -hr * 0.6, hr * 0.45, hc, PAT.NOISE);
    if (L.hairStyle === 'pony') { ball(0, hy + hr * 0.2, -hr * 1.0, hr * 0.3, hc, PAT.NOISE); box(0, hy - hr * 1.6, -hr * 1.1, hr * 0.4, hr * 1.7, hr * 0.4, hc, PAT.NOISE, { rx: 0.15 }); }
    if (L.hairStyle === 'braids') for (const s of [-1, 1]) box(s * hr * 0.7, hy - hr * 2.2, hr * 0.1, hr * 0.32, hr * 1.9, hr * 0.32, hc, PAT.NOISE);
    if (L.ears === 'elf') for (const s of [-1, 1]) cone(s * hr * 0.95, hy - hr * 0.1, 0, hr * 0.14, hr * 0.7, 4, L.skin, 0, { rz: -s * 1.1 });
    if (L.horns && L.hat !== 'helmet') for (const s of [-1, 1]) cone(s * hr * 0.55, hy + hr * 0.55, hr * 0.1, hr * 0.2, hr * 0.85, 5, L.hornC ?? 0x2a1a14, 0, { rz: -s * 0.45, rx: -0.2 });
    if (L.tail) { B.push(0, -torsoH * 0.05, -td * 0.55, 0, 0.9); cyl(0, -0.4, 0, 0.02, 0.035, 0.55, 5, L.skin, 0); cone(0, 0.12, 0, 0.06, 0.14, 4, L.skin, 0); B.pop(); }
    // beard
    if (L.beard === 'full') ball(0, hy - hr * 1.25, hr * 0.48, hr * 0.62, L.beardC ?? hc, PAT.NOISE, { sy: 1.1, sz: 0.8 });
    if (L.beard === 'long') { ball(0, hy - hr * 1.2, hr * 0.5, hr * 0.7, L.beardC ?? hc, PAT.NOISE, { sz: 0.8 }); cone(0, hy - hr * 2.9, hr * 0.62, hr * 0.62, hr * 1.9, 6, L.beardC ?? hc, PAT.NOISE, { rx: PI }); for (const s of [-1, 1]) cyl(s * hr * 0.25, hy - hr * 3.1, hr * 0.7, hr * 0.12, hr * 0.12, hr * 0.14, 6, MET.gold, PAT.METAL); }
    if (L.beard === 'mustache') box(0, hy - hr * 0.42, hr * 0.95, hr * 0.8, hr * 0.14, 0.04, L.beardC ?? hc, 0);
    // hats
    const hc2 = L.hatC ?? 0x3a2a5a;
    if (L.hat === 'wizard') { cyl(0, hy + hr * 0.45, 0, hr * 1.9, hr * 1.9, 0.03, 14, hc2, PAT.NOISE); cone(0, hy + hr * 0.45, 0, hr * 1.05, hr * 3.6, 9, hc2, PAT.NOISE, { rx: -0.18 }); sph(0, hy + hr * 1.6, -hr * 0.1, hr * 0.18, MET.gold, 0, { det: 0, em: 1 }); }
    if (L.hat === 'hood') { ball(0, hy - hr * 0.95, -hr * 0.08, hr * 1.22, hc2, PAT.NOISE, { sy: 1.15, ws: 12, hs: 8 }); cone(0, hy + hr * 0.1, -hr * 1.05, hr * 0.5, hr * 1.2, 6, hc2, PAT.NOISE, { rx: -2.3 }); }
    if (L.hat === 'cap') { cyl(0, hy + hr * 0.3, -hr * 0.05, hr * 1.02, hr * 1.06, hr * 0.5, 12, hc2, PAT.NOISE); box(0, hy + hr * 0.32, hr * 0.95, hr * 1.4, 0.03, hr * 0.7, hc2, 0); }
    if (L.hat === 'chef') { cyl(0, hy + hr * 0.3, 0, hr * 1.02, hr * 1.02, hr * 0.5, 12, 0xf4f0e8, PAT.NOISE); ball(0, hy + hr * 1.1, 0, hr * 1.15, 0xf4f0e8, PAT.NOISE, { sy: 0.7 }); }
    if (L.hat === 'helmet') { ball(0, hy - hr * 0.4, 0, hr * 1.18, MET.steel, PAT.METAL, { ws: 12, hs: 8, sy: 0.95 }); box(0, hy - hr * 0.6, hr * 1.12, 0.05, hr * 0.9, 0.05, MET.steel, PAT.METAL); if (L.horns) for (const s of [-1, 1]) cone(s * hr * 1.05, hy + hr * 0.1, 0, hr * 0.22, hr * 0.9, 6, 0xe8dcc0, 0, { rz: -s * 0.9 }); }
    if (L.hat === 'kerchief') ball(0, hy - hr * 0.88, -hr * 0.1, hr * 1.12, hc2, PAT.NOISE, { sy: 1.0, ws: 12, hs: 8 });
    if (L.hat === 'straw') { cyl(0, hy + hr * 0.42, 0, hr * 2.3, hr * 2.3, 0.03, 14, 0xd8b65a, PAT.STRAW); cyl(0, hy + hr * 0.42, 0, hr * 0.9, hr * 1.05, hr * 0.6, 12, 0xd8b65a, PAT.STRAW); box(0, hy + hr * 0.5, 0, hr * 2.12, hr * 0.12, hr * 2.12, 0x8a3a2a, 0, { ry: PI / 4, sx: 0.0 + 1 }); }
    if (L.hat === 'veil') { ball(0, hy - hr * 0.95, -hr * 0.12, hr * 1.2, hc2, PAT.NOISE, { sy: 1.2, ws: 12, hs: 8 }); box(0, hy - hr * 2.2, -hr * 0.7, hr * 2.3, hr * 2.2, hr * 0.6, hc2, PAT.NOISE); box(0, hy + hr * 0.25, hr * 0.75, hr * 2.1, hr * 0.28, hr * 0.3, 0xf4f0e8, 0); }
    // cloak / cape
    if (L.cloak) { box(0, -torsoH * 0.55, -td * 0.62, tw * 1.15, torsoH * 1.5, 0.05, L.cloak, PAT.NOISE, { rx: 0.08 }); box(0, torsoH * 0.88, -td * 0.2, tw * 1.1, 0.1, td * 0.9, L.cloak, PAT.NOISE); }
    // back items
    if (L.back === 'axe') { B.push(0, torsoH * 0.5, -td * 0.75, 0, 0, 0.6); cyl(0, -0.55, 0, 0.025, 0.025, 1.15, 5, WOOD.mid); box(0.12, 0.4, 0, 0.26, 0.24, 0.03, MET.steel, PAT.METAL); box(-0.12, 0.4, 0, 0.26, 0.24, 0.03, MET.steel, PAT.METAL); B.pop(); }
    if (L.back === 'pack') { box(0, torsoH * 0.3, -td * 0.85, tw * 0.7, torsoH * 0.55, 0.18, 0x6a4a2a, PAT.NOISE); cyl(tw * 0.3, torsoH * 0.88, -td * 0.85, 0.06, 0.06, tw * 0.6, 7, 0x8a6a4a, PAT.NOISE, { rz: PI / 2 }); }
    if (L.hip === 'sword') { B.push(-tw * 0.55, torsoH * 0.3, 0.02, 0, 0.35, 0.1); box(0, -0.75, 0, 0.07, 0.75, 0.04, 0x3a2a1e); box(0, 0, 0, 0.2, 0.04, 0.05, MET.brass, PAT.METAL); box(0, 0.04, 0, 0.035, 0.15, 0.035, 0x4a2a1a); B.pop(); }
    if (L.chest === 'lute') { B.push(0.02, torsoH * 0.2, td * 0.7, 0, 0, -0.8); ball(0, 0, 0, 0.17, 0xb07a3a, PAT.PLANK, { sz: 0.45, sy: 1.15 }); box(0, 0.14, 0.03, 0.05, 0.45, 0.03, 0x6a4a2a); B.pop(); }
  }, hips, 0, 0, 0);
  // arms
  const armLen = 0.62 * S * (L.build === 'dwarf' ? 0.92 : 1);
  const shY = torsoH * 0.92;
  for (const s of [-1, 1]) {
    const arm = partMesh(() => {
      box(0, -armLen * 0.55, 0, 0.11 * S * W * 0.95, armLen * 0.62, 0.12 * S, L.sleeve ?? L.shirt, PAT.NOISE);
      box(0, -armLen * 0.95, 0, 0.095 * S, armLen * 0.42, 0.1 * S, L.sleeve2 ?? L.sleeve ?? L.shirt, PAT.NOISE);
      ball(0, -armLen, 0.01, 0.06 * S, L.skin, 0, { ws: 6, hs: 5 });
    }, hips, s * (tw / 2 + 0.065 * S), shY, 0);
    if (s > 0) c.armR = arm; else c.armL = arm;
  }
  // held items
  const hand = (side: number, fn: () => void) => partMesh(fn, side > 0 ? c.armR : c.armL, 0, -armLen, 0.02);
  if (L.item === 'staff') { c.item = hand(1, () => { cyl(0, -0.5, 0, 0.025, 0.03, 1.75, 6, 0x5a3a24, PAT.BARK); torus(0, 1.25, 0, 0.09, 0.02, 4, 8, 0x6a4a2a); sph(0, 1.3, 0, 0.075, 0x9ae8ff, 0, { det: 1, em: 3.2 }); }); c.orb = new V3(0, 1.3, 0); }
  if (L.item === 'hammer') c.item = hand(1, () => { cyl(0, -0.05, 0, 0.022, 0.022, 0.45, 5, WOOD.mid, 0, { rx: PI / 2 + 0.2 }); box(0, -0.03, 0.42, 0.22, 0.1, 0.1, MET.iron, PAT.METAL); });
  if (L.item === 'ladle') c.item = hand(1, () => { cyl(0, 0, 0, 0.018, 0.018, 0.75, 5, WOOD.light, 0, { rx: PI - 0.3 }); ball(0, -0.7, -0.2, 0.07, MET.iron, 0); });
  if (L.item === 'book') c.item = hand(-1, () => { box(0, 0, 0.1, 0.22, 0.04, 0.3, 0x6a2a2a, PAT.NOISE, { rx: -0.6 }); });
  if (L.item === 'mug') c.item = hand(1, () => { cyl(0, -0.02, 0.06, 0.05, 0.045, 0.12, 8, WOOD.light, PAT.PLANK); });
  if (L.item === 'spear') c.item = hand(1, () => { cyl(0, -0.9, 0, 0.022, 0.022, 2.3, 5, WOOD.mid); cone(0, 1.4, 0, 0.05, 0.25, 4, MET.steel, PAT.METAL); });
  if (L.item === 'basket') c.item = hand(-1, () => { lathe(0, -0.12, 0.06, [[0.001, 0], [0.13, 0], [0.18, 0.15], [0.001, 0.15]], 8, 0xa8844e, PAT.STRAW); torus(0, 0.03, 0.06, 0.15, 0.012, 3, 8, 0x8a6a3a, 0, { ry: PI / 2, arc: PI }); ball(0.05, 0.05, 0.06, 0.05, 0xc0302a, 0); ball(-0.05, 0.05, 0.08, 0.05, 0x9cbf3a, 0); });
  if (L.item === 'rod') c.item = hand(1, () => { cyl(0, 0, 0, 0.015, 0.02, 2.4, 5, WOOD.light, 0, { rx: 1.05 }); });
  if (L.item === 'pitchfork') c.item = hand(1, () => { cyl(0, -0.9, 0, 0.022, 0.022, 2.0, 5, WOOD.mid); for (const s of [-1, 0, 1]) cyl(s * 0.06, 1.1, 0, 0.01, 0.012, 0.3, 4, MET.iron); box(0, 1.08, 0, 0.16, 0.03, 0.03, MET.iron); });
  if (L.item === 'candle') { c.item = hand(1, () => { cyl(0, 0, 0.08, 0.025, 0.025, 0.2, 6, 0xf1e4c0); flame(0, 0.2, 0.08, 1.1); }); }
  if (L.item === 'needles') c.item = hand(1, () => { for (const s of [-1, 1]) cyl(s * 0.04, 0, 0.1, 0.006, 0.006, 0.28, 4, 0xc8b08a, 0, { rz: s * 0.6 }); ball(0, -0.05, 0.12, 0.06, 0xb83a5a, PAT.NOISE); });
  if (L.item === 'quill') c.item = hand(1, () => { cyl(0, 0, 0.05, 0.004, 0.012, 0.25, 4, 0xf4f0e8, 0, { rx: 0.4 }); });
  // legs (thigh + shin with knee)
  for (const s of [-1, 1]) {
    const leg = partMesh(() => { box(0, -thigh, 0, 0.13 * S * W * 0.9, thigh + 0.02, 0.14 * S, L.pants, PAT.NOISE); }, hips, s * tw * 0.24, 0, 0);
    const knee = partMesh(() => {
      box(0, -thigh + 0.1, 0, 0.12 * S * W * 0.9, thigh - 0.1, 0.13 * S, L.pants, PAT.NOISE);
      box(0, -thigh, 0.03, 0.135 * S * W * 0.9, 0.22, 0.2 * S, L.boots, PAT.NOISE);
    }, leg, 0, -thigh, 0);
    if (s > 0) { c.legR = leg; c.kneeR = knee; } else { c.legL = leg; c.kneeL = knee; }
  }
  // blob shadow
  const blob = new THREE.Mesh(BLOB_GEO, blobMat);
  blob.scale.setScalar(tw * 2.4 + 0.2); blob.position.y = 0.02; blob.renderOrder = 2;
  root.add(blob);
  c.blob = blob;
  return Object.assign(c, { root, hips, legH, torsoH, headY: legH + torsoH + 0.1 + hr * 2.2, look: L, tw });
}
const BLOB_GEO: THREE.CircleGeometry = new THREE.CircleGeometry(0.5, 20).rotateX(-PI / 2);
const blobMat: THREE.MeshBasicMaterial = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
})();
function cone(x: number, y: number, z: number, r: number, h: number, seg: number, c: THREE.ColorRepresentation, pat = 0, o: Record<string, unknown> = {}): void { cyl(x, y, z, 0, r, h, seg, c, pat, o); }
