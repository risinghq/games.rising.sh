// ---- folk & beasts --------------------------------------------------------------------------------------------------
const SKINS = [0xe8c0a0, 0xe0b08a, 0xd8a888, 0xc89070, 0xb87a58, 0x8a5a3a, 0xf0d2b8];
const HAIRS = [0x2a1a12, 0x4a2e1e, 0x6a3a1e, 0x8a5a2a, 0xd8a040, 0x5a5a5a, 0xd8d4cc, 0xa8442a];
const CLOTHS = [0x6a4a3a, 0x8a3a3a, 0x3a5a6a, 0x5a7a4a, 0x8a6a2a, 0x6a4a6a, 0x4a6a8a, 0x7a5a3a, 0x8a2a4a];
type EditorLook = Record<string, string | number | boolean | THREE.Color | undefined>;
const NPC_LOOKS: Record<string, EditorLook> = {
  villager: {}, farmer: { hat: 'straw', item: 'pitchfork', beard: 'full', pants: 0x5a4a3a }, guard: { hat: 'helmet', item: 'spear', mail: true, shirt: 0x7a2a22, beard: 'mustache' },
  elder: { hairStyle: 'bald', beard: 'full', hair: 0xe8e4dc, beardC: 0xf0ece4, cloak: 0x6a2a2a, dress: 0x3a2a4a }, child: { build: 'child' },
  smith: { build: 'stout', apron: 0x3a2a1e, item: 'hammer', sleeve: 'skin' }, baker: { build: 'stout', apron: 0xf4efe4, hat: 'chef', shirt: 0xe8dcc8, dress: 0x8a5a2a },
  wizard: { build: 'tall', hat: 'wizard', hatC: 0x3a2a7a, beard: 'long', hair: 0xe8e8f0, item: 'staff', shirt: 0x3a2a6a, dress: 0x2a1e5a }, fisher: { hat: 'cap', hatC: 0x2a3a4a, item: 'rod', shirt: 0x3a5a6a, beard: 'full' },
  bard: { hat: 'cap', hatC: 0x8a2a4a, chest: 'lute', shirt: 0x8a2a4a, sleeve: 0xd8c8a8, hairStyle: 'pony' }, traveller: { hat: 'hood', hatC: 0x4a5a3a, cloak: 0x4a5a3a, back: 'pack', item: 'staff' },
  monk: { hat: 'hood', hatC: 0x6a5a4a, dress: 0x6a5a4a, shirt: 0x6a5a4a, item: 'candle' }, noble: { cloak: 0x5a2a6a, shirt: 0x7a3a8a, sleeve: 0xe8dcc8, hip: 'sword', beard: 'mustache' },
  witch: { hat: 'wizard', hatC: 0x2a2a2a, dress: 0x2a2a3a, shirt: 0x3a2a3a, hairStyle: 'long', hair: 0x2a2a2a, item: 'staff' },
};
const NPC_HELLO: Record<string, string[]> = { villager: ['Evening.', 'Lovely night for it.'], farmer: ['Fine weather for the harvest.', 'Mind the furrows.'], guard: ['Move along, traveller.', 'All quiet. So far.'], elder: ['When I was young, this was all fields.'],
  child: ['You can’t catch me!'], smith: ['Mind the sparks.'], baker: ['Bread’s still warm.'], wizard: ['Hmm? Ah. A visitor.'], fisher: ['Shh. You’ll scare the fish.'], bard: ['♪ la la la ♪'], traveller: ['Long road behind me. Longer one ahead.'],
  monk: ['Peace to you.'], noble: ['Do you know who I am?'], witch: ['Don’t touch the cauldron, dear.'] };
function npcLook(P: EditorProps, key: string): EditorLook {
  const r = makeRng(hashStr(key)), pk = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
  const base: EditorLook = { skin: pk(SKINS), hair: pk(HAIRS), hairStyle: pk(['short', 'short', 'long', 'bun', 'pony', 'braids']), shirt: pk(CLOTHS), pants: pk([0x4a3a2e, 0x3a3a3a, 0x5a4a3a, 0x3a3028]), boots: pk([0x3a2a1e, 0x2a2018]) };
  if (r() < 0.3) base.dress = pk(CLOTHS);
  if (r() < 0.25) { base.hat = pk(['cap', 'kerchief', 'hood']); base.hatC = pk(CLOTHS); }
  const L = Object.assign(base, NPC_LOOKS[P.look! || 'villager'] || {});
  if (L.sleeve === 'skin') L.sleeve = L.skin;
  if (P.shirt!) { L.shirt = hexc(P.shirt!); if (L.dress && !NPC_LOOKS[P.look! || 'villager']?.dress) L.dress = shade(hexc(P.shirt!), 0.75); }
  if (P.hair!) L.hair = hexc(P.hair!);
  if (P.hat! && P.hat !== 'auto') { if (P.hat! === 'none') delete L.hat; else { L.hat = P.hat!; if (!L.hatC) L.hatC = pk(CLOTHS); } }
  return L;
}
akind('npc', { cat: 'Folk & beasts', icon: 'person', label: 'Person', desc: 'Someone to talk to. Give them lines to say, and replies for you.', named: true, r: 0.5, lift: true,
  props: {
    title: AP.str(), look: AP.en('villager', Object.keys(NPC_LOOKS)),
    shirt: AP.col(null, { none: true }), hair: AP.col(null, { none: true }), hat: AP.en('auto', ['auto', 'none', 'hood', 'cap', 'straw', 'wizard', 'helmet', 'kerchief', 'chef', 'veil']),
    pose: AP.en('stand', ['stand', 'sit', 'ground', 'kneel', 'lie']), act: AP.en('none', ['none', 'wave', 'hammer', 'stir', 'wipe', 'read', 'knit', 'fish', 'pray', 'drink', 'strum', 'write', 'warm', 'point'], { label: 'doing' }),
    mode: AP.en('idle', ['idle', 'wander', 'patrol']), roam: AP.num(4, 1, 20, 0.5, { label: 'wander radius' }), route: { t: 'points', def: null, rel: true, label: 'patrol route' },
    talk: { t: 'script', def: null }, mutter: AP.lines({ label: 'mutters' }),
  },
  build(h: EditorHandle, o: EditorResolved) {
    const P = o.P, talk = P.talk! && P.talk!.length ? P.talk! : null;
    const c = new Character({ id: h.fid, name: o.name || 'Stranger', title: P.title!, x: o.x, z: o.z, y: o.y, face: o.ry, look: npcLook(P, h.fid),
      pose: P.pose! === 'ground' ? 'sit' : P.pose!, sitY: P.pose! === 'ground' ? 0.12 : 0.46, act: P.act! === 'none' ? null : P.act!,
      lines: talk ? [] : (NPC_HELLO[P.look!] || NPC_HELLO.villager), amb: P.mutter! && P.mutter!.length ? P.mutter!.slice() : undefined }) as EditorNpcCharacter;
    if (P.pose! === 'lie') c.yaw0 = o.ry;
    if (talk) c.talkFn = async () => { for (const [w, line] of talk) await say(w === 'reply' ? 'you' : c, line); };
    if (P.mode! === 'patrol' && P.route! && P.route!.length >= 2) { const hdr = h.area.hdr!; const route = P.route!.map(([x, z]: EditorPoint): [number, number] => [hdr.x + x, hdr.z + z]); c.mode = 'patrol'; c.wp = route; c.x = route[0][0]; c.z = route[0][1]; c.y = ystand(c.x, c.z); c.smoothY = c.y; }
    else if (P.mode! === 'wander') c.wander = P.roam!;
    h.group!.add(c.root);
  } });
function areaAnimals(kind: string, h: EditorHandle, o: EditorResolved, n: number, r: number, fn: (animal: ActorAnimal, index: number) => void) {
  for (let i = 0; i < n; i++) {
    const a = makeAnimal(kind), ang = R() * TAU, d = Math.sqrt(R()) * r;
    a.x = o.x + Math.cos(ang) * d; a.z = o.z + Math.sin(ang) * d; a.y = terrainH(a.x, a.z); a.ry = rnd(0, TAU); a.t = rnd(0, 5);
    if (fn) fn(a, i);
    h.group!.add(a.root);
  }
}
akind('chickens', { cat: 'Folk & beasts', icon: 'chicken', desc: 'A few hens scratching about.', r: 1, rot: false, props: { count: AP.int(5, 1, 16), radius: AP.num(3, 1, 12, 0.5) }, pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) { const r = o.P.radius!; areaAnimals('chicken', h, o, o.P.count!, r, (a: ActorAnimal) => { a.area = [o.x - r, o.z - r, o.x + r, o.z + r]; }); } });
akind('sheep', { cat: 'Folk & beasts', icon: 'sheep', desc: 'A small flock.', r: 2, rot: false, props: { count: AP.int(4, 1, 16), radius: AP.num(6, 2, 20, 0.5) }, pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) { const r = o.P.radius!; areaAnimals('sheep', h, o, o.P.count!, r, (a: ActorAnimal) => { a.area = [o.x - r, o.z - r, o.x + r, o.z + r]; }); } });
akind('ducks', { cat: 'Folk & beasts', icon: 'duck', desc: 'Ducks paddling in circles. Put them on water.', r: 1.5, rot: false, props: { count: AP.int(3, 1, 10), radius: AP.num(3, 1, 12, 0.5) }, pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) { const r = o.P.radius!; areaAnimals('duck', h, o, o.P.count!, r, (a: ActorAnimal) => { a.orbit = { x: o.x, z: o.z, r: rnd(0.35, 1) * r, sp: rnd(0.25, 0.4) * (R() < 0.5 ? 1 : -1), a: rnd(0, TAU) }; }); } });
akind('cat', { cat: 'Folk & beasts', icon: 'cat', desc: 'A cat, asleep. There’s always a cat.', r: 0.3, lift: true, sticky: true,
  build(h: EditorHandle, o: EditorResolved) { const a = makeAnimal('cat'); a.x = o.x; a.z = o.z; a.y = o.y; a.ry = o.ry; a.sleep = true; h.group!.add(a.root); } });
akind('bats', { cat: 'Folk & beasts', icon: 'bat', desc: 'Bats circling overhead.', r: 1.5, rot: false, props: { count: AP.int(4, 1, 12), radius: AP.num(3, 1, 12, 0.5), height: AP.num(3, 1, 12, 0.5) }, pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) { const r = o.P.radius!; areaAnimals('bat', h, o, o.P.count!, r, (a: ActorAnimal) => { a.orbit = { x: o.x, z: o.z, r: rnd(0.4, 1) * r, sp: rnd(0.8, 1.4) * (R() < 0.5 ? 1 : -1), a: rnd(0, TAU), y: o.y + o.P.height!, ph: rnd(0, TAU) }; }); } });
