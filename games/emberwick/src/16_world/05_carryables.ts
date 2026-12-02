
// ---- carrying things: the toad, the cat, Nettle's sack ------------------------------------------------------------
function carryShow(kind: StoryID | null | undefined): void {
  if (STORY.carry) { STORY.carry.parent?.remove(STORY.carry); STORY.carry = null; }
  player.carryItem = kind || null;
  if (!kind) return;
  const b = new Batch();
  withLocal(() => {
    B.to(b); B.occ = 0;
    if (kind === 'toad') toadGeo();
    else if (kind === 'cat') { ball(0, 0.13, 0, 0.2, 0x8a8a8a, PAT.NOISE, { sx: 1.0, sy: 0.6, sz: 1.2 }); ball(0.12, 0.15, 0.16, 0.1, 0x8a8a8a, PAT.NOISE); for (const s of [-1, 1]) cone(0.12 + s * 0.05, 0.22, 0.16, 0.035, 0.07, 4, 0x8a8a8a, 0); box(-0.1, 0.03, 0.14, 0.05, 0.06, 0.05, 0xf0ece0, 0); }
    else if (kind === 'sack') { ball(0, 0.15, 0, 0.18, 0x5a4a3a, PAT.NOISE, { sy: 1.2 }); cyl(0, 0.33, 0, 0.04, 0.07, 0.08, 6, 0x5a4a3a, PAT.NOISE); }
  });
  const m = new THREE.Mesh(b.toGeometry(), charMatFree);
  m.castShadow = true;
  m.position.set(0.05, -0.62, 0.22); m.rotation.y = -PI / 2;
  player.rig.armR.add(m); STORY.carry = m;
}
function placeCatHome(): void { if (STORY.homeCat) STORY.homeCat.root.visible = true, STORY.homeCat.hidden = false; }
function placeToadHome(): void {
  const p = SITES.toadTank; if (!p || !STORY.toad) return;
  if (!STORY.toad.parent) scene.add(STORY.toad);
  STORY.toad.position.set(p.x, p.y + 0.86, p.z); STORY.toad.rotation.y = rnd(0, TAU); STORY.toad.visible = true; STORY.toad.userData.home = true;
}
