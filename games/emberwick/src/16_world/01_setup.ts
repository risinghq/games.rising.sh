
// ---- setup: runs once at boot, after everything is built and everyone is spawned ---------------------------
function setupStory(): void {
  storyMat.surf = worldMat({ rough: 0.8 });
  storyMat.free = worldMat({ rough: 0.8, layer: 0 });
  for (const c of CHARS) remember(c);
  // Orrin is not in his tower: he is in a cocoon of gloam at the foot of the great tree
  const orrin = N('orrin');
  if (orrin) { orrin.talkable = false; orrin.act = null; putAt(orrin, SITES.cocoon.x, SITES.cocoon.z, PI * 0.9, { pose: 'kneel' }); remember(orrin); }
  // Mother Hesk, in her hut on the fen
  { const p: StoryXYZ = V.hesk.localY(0.6, V.hesk.levels[0], -0.9);
    const h = new Character({ id: 'hesk', name: 'Mother Hesk', title: 'Wisp-wife of the fen', x: p.x, z: p.z, y: p.y, face: (V.hesk.s.rot ?? 0) * DEG + PI * 0.15, act: 'stir', b: V.hesk, f: 0,
      look: { skin: 0xd8b49a, hair: 0xe0dcd0, hairStyle: 'long', build: 'slim', shirt: 0x4a5a3a, sleeve: 0x4a5a3a, dress: 0x3a4a2e, cloak: 0x5a6a4a, hat: 'hood', hatC: 0x5a6a4a, item: 'ladle', boots: 0x3a2e22 },
      amb: ['*stir stir*', 'Don’t touch the jars.', 'Hmph.'] });
    remember(h); }
  // Ada, who waits in her barrow (unseen until her candles are lit)
  { const T: StoryXYZ = UGP.adaTomb; const a: StoryCharacter = makeEcho({ id: 'ada', name: 'Ada Emberwick', title: 'The first Kindler', x: T.x - 0.2, z: T.z + 1.4, y: T.y, face: PI, ug: true,
      look: { skin: 0xd8c8b8, hair: 0x5a4a3a, hairStyle: 'braids', shirt: 0x5a5a6a, sleeve: 0x5a5a6a, dress: 0x4a4a5a, cloak: 0x3a3a4a, item: 'candle' } });
    a.talkable = true; a.away = true; a.ug = true; a.ghost = true; remember(a); a.spawn!.away = true; }
  // hats in the world
  const T = V.tower;
  addHat('thinking', T.localY(0.35, T.levels[2] + 0.8, -3.35), { b: T, f: 2, c: 0x2a3a6a });
  addHat('camping', { x: SITES.camp.x + 1.5, y: terrainH(SITES.camp.x + 1.5, SITES.camp.z + 0.9) + 0.02, z: SITES.camp.z + 0.9 }, { c: 0x4a5a2a });
  addHat('visiting', { x: UGP.adaTomb.x - 0.55, y: UGP.adaTomb.y + 1.02, z: UGP.adaTomb.z + 0.15 }, { ug: true, c: 0x3a2a3a });
  { const sx = SITES.sheaf.x - 9, sz = SITES.sheaf.z + 6; addHat('garden', { x: sx, y: terrainH(sx, sz) + 1.92, z: sz }, { c: 0x5a3a2a }); }
  addHat('invisible', UGP.hatInvisible, { ug: true, c: 0x4a5a8a, hidden: true });
  // the tiny hat on the sleeping troll's head
  { const tr = N('troll'); if (tr && tr.headG) { const m = new THREE.Mesh(hatMesh(0x6a2a5a), storyMat.free); m.position.set(0.08, 0.86, -0.02); m.rotation.set(-0.3, 0, 0.35); m.scale.setScalar(0.9); tr.headG.add(m); HAT_OBJ.diplomacy = { mesh: m, worn: true }; } }
  // the barrow's sealing slab
  { const D: StoryXYZ = SITES.barrowDoor, b = new Batch();
    withLocal(() => { B.to(b); B.occ = 1; box(0, -0.3, 0, 0.4, 2.85, 2.7, 0x8e8c82, PAT.STONE); for (let i = 0; i < 3; i++) box(0.21, 0.6 + i * 0.6, 0, 0.02, 0.06, 1.6 - i * 0.3, 0xd8d0b0, 0, { em: -0.6, occ: 0 }); });
    const m = new THREE.Mesh(b.toGeometry(), storyMat.surf); m.position.set(D.x + 0.65, D.y, D.z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    // while the slab is shut it also fills the passage cut into the mound behind it, so nobody can climb
    // down off the barrow into the doorway and get stuck there
    const col: CoreBoxCollider = addColW(D.x - 1.2, D.z, 2.1, 1.45, 1, 0, D.y - 0.5, D.y + 6, 'slab');
    STORY.slab = { mesh: m, col, y0: D.y, t: null }; }
  // the cocoon round Orrin
  { const c: StoryXYZ = SITES.cocoon, m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), gloamMaterial(0x07040c, 0x5a3a9a));
    m.scale.set(0.95, 1.2, 0.95); m.position.set(c.x, c.y + 0.75, c.z); m.material.uniforms.uFade.value = 0.92; scene.add(m); STORY.cocoon = m; }
  buildHart();
  // the fen's wisps
  for (const s of WISPSPOTS) addWisp(s.x, s.z);
  // the cat on the mere and the toad on his island
  { const a: StoryAnimal = makeAnimal('cat'); a.x = SITES.catIsle.x - 0.3; a.z = SITES.catIsle.z + 0.2; a.y = terrainH(a.x, a.z); a.ry = 2.2; a.sleep = true; STORY.cat = a; }
  { const b = new Batch(); withLocal(() => { B.to(b); B.occ = 0; toadGeo(); });
    const m: THREE.Mesh = new THREE.Mesh(b.toGeometry(), storyMat.surf); const x = SITES.toadIsle.x - 0.6, z = SITES.toadIsle.z + 0.2; m.position.set(x, terrainH(x, z) + 0.02, z); m.rotation.y = 2.4; m.castShadow = true; scene.add(m); STORY.toad = m; }
  // the weaver's own cat is out on the fen, not by the fire
  STORY.homeCat = ANIMALS.find((a) => a.kind === 'cat' && a.b === V.weaver);
  // spots you can use
  setupSpots();
  setupZones();
  // fires that are only for later
  for (const id of ['bonfire']) { const f: StoryFire | undefined = fireById(id); if (f) f.locked = 'midnight'; }
  LOCKED_MSG.bonfire = () => q('main') < 15 ? 'The Kindling bonfire is for midnight, and for the Hearthstone.' : 'Not yet. Midnight.';
  LOCKED_MSG.hollow0 = LOCKED_MSG.hollow1 = LOCKED_MSG.hollow2 = LOCKED_MSG.hollow3 = () => 'A cold brazier, full of grey ash. It will take fire once the Hollow wakes.';
  for (let k = 0; k < 4; k++) { const f: StoryFire | undefined = fireById('hollow' + k); if (f) f.locked = 'hollowAwake'; }
  for (let k = 0; k < 7; k++) { const f: StoryFire | undefined = fireById('stone' + k); if (f) { f.puzzle = k; } }
  { const f: StoryFire | undefined = fireById('camp_orrin'); if (f) f.locked = 'campOpen'; LOCKED_MSG.camp_orrin = () => 'A cold campfire, a bedroll, an empty biscuit tin. Somebody camped here for days, and left in a hurry.'; }
  const wf: StoryFire | undefined = fireById('wf_square'); if (wf) setFireLit(wf, true, true);
  REVEALS.push({ x: UGP.cryptWall.x, z: UGP.cryptWall.z, r: 2.5, show(k: number): void { if (k > 0.8 && UG.zone === 'crypt' && !G.flags.cryptWall) dispelCryptWall(); } });
  REVEALS.push({ x: UGP.hatInvisible.x, z: UGP.hatInvisible.z, r: 1, show(k: number): void { if (k > 0.6 && UG.zone === 'vault') G.flags.sawInvisible = true; } });
  REVEALS.push({ x: SITES.altar.x, z: SITES.altar.z, r: 2, show(k: number): void { if (k > 0.6) G.flags.readAltar = true; } });
}
