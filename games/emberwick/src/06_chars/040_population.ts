// ---- spawn everyone ----------------------------------------------------------
const PARTY: Character[] = [];
let player!: Character;
function inB(b: Building, f: number, x: number, z: number, face = 0, extra: Record<string, unknown> = {}): ActorInB {
  const p = b.localY(x, b.levels[f], z);
  return { x: p.x, y: p.y, z: p.z, face: face + (b.s.rot || 0) * DEG, b, f, ...extra };
}
const LOOKS: Record<string, ActorLook> = {
  hero: { skin: 0xe8b894, hair: 0x6a3a1e, hairStyle: 'short', shirt: 0x7a5a3a, sleeve: 0x7a5a3a, pants: 0x4a3a2e, boots: 0x3a2618, cloak: 0x2f5a3a, hat: 'hood', hatC: 0x2f5a3a, hip: 'sword', back: 'pack' },
  dwarf: { skin: 0xd8a07a, hair: 0xb8562a, beard: 'long', build: 'dwarf', shirt: 0x7a2a22, mail: true, pants: 0x4a3a2a, boots: 0x2a2018, hat: 'helmet', horns: true, back: 'axe', belt: 0x5a3a1e },
  elf: { skin: 0xf0d2b8, hair: 0xe8e0c8, hairStyle: 'long', ears: 'elf', build: 'tall', shirt: 0x3a4a8a, sleeve: 0x3a4a8a, dress: 0x2a3a6a, boots: 0x3a2a3a, cloak: 0x5a3a7a, item: 'staff', belt: 0xc79b3e },
};
function spawnPeople(): void {
  const P = [-4.5, -14.8];
  player = new Character({ id: 'player', name: 'You', x: P[0], z: P[1], face: PI, look: LOOKS.hero, r: 0.34, talk: false, free: true });
  player.act = null;
  const brakka = new Character({ id: 'brakka', name: 'Brakka', title: 'Dwarf · Axe-for-hire', x: P[0] + 1.3, z: P[1] + 1.6, face: PI, look: LOOKS.dwarf, r: 0.32, free: true,
    lines: ['Lead on. I\'ll be right behind you. Well — slightly behind, and a bit below.', 'If anything in this village needs hitting, I\'m your dwarf.', 'Never trusted magic. Very handy, though.'] });
  const elowen = new Character({ id: 'elowen', name: 'Elowen', title: 'Elven mage', x: P[0] - 1.2, z: P[1] + 2.4, face: PI, look: LOOKS.elf, r: 0.3, act: 'staff', free: true,
    lines: ['After sundown my staff will light the way. Stay close.'] });
  PARTY.push(player, brakka, elowen);
  brakka.follow = 1.7; elowen.follow = 3.3;

  const I = V.inn, S = V.store, F = V.smithy, C = V.chapel, T = V.tower, K = V.bakery, W = V.weaver;
  const npc = (o: ActorNpcSpec) => new Character(o);
  npc({ id: 'marta', name: 'Marta', title: 'Innkeeper', ...inB(I, 0, -3.8, -3.85, 0), act: 'wipe',
    look: { skin: 0xe8b090, hair: 0xa8442a, hairStyle: 'bun', build: 'stout', shirt: 0xe8dcc8, sleeve: 0xe8dcc8, dress: 0x4a6a3a, apron: 0xf4efe4, boots: 0x3a2a1e },
    lines: ['Welcome to the Gilded Goose, love! Hot cider\'s on the hob, and the stew is only slightly haunted.', 'Rooms are up the stairs at the back. Mind the creaky one, fourth from the top.', 'If you\'re after the good cider, Dunstan\'s down in the cellar. Stairs by the back wall.', 'Hot cider, on the house tonight.'],
    amb: ['Cider\'s hot!', 'Who ordered the stew?'] });
  const st0 = [-2.9 + 0.98 * Math.cos(0.4), 1.5 + 0.98 * Math.sin(0.4)];
  npc({ id: 'fennick', name: 'Old Fennick', title: 'Regular', ...inB(I, 0, st0[0], st0[1], Math.atan2(-2.9 - st0[0], 1.5 - st0[1])), pose: 'sit', sitY: 0.5, act: 'drink',
    look: { skin: 0xd8a888, hair: 0xd8d4cc, hairStyle: 'bald', beard: 'full', beardC: 0xe0dcd4, shirt: 0x5a4a6a, pants: 0x3a3a3a, item: 'mug' },
    lines: ['Sixty harvests I\'ve sat on this stool. Sixty! The stool\'s held up better than I have.', 'In my day smugglers ran brandy under this very floor. Tunnels everywhere. Probably still are.', 'Sixty Harvests. Never missed a Kindling.'],
    amb: ['*hic*', 'Another round!'] });
  npc({ id: 'lyle', name: 'Lyle', title: 'Bard', ...inB(I, 0, -4.75, 1.1, -PI / 2 - 0.3), pose: 'sit', sitY: 0.52, act: 'strum',
    look: { skin: 0xe8c0a0, hair: 0x2a1a12, hairStyle: 'pony', shirt: 0x8a2a4a, sleeve: 0xd8c8a8, pants: 0x3a2a4a, hat: 'cap', hatC: 0x8a2a4a, chest: 'lute' },
    lines: ['Oh, the goose was gold and the ale was brown... I\'m still working on the second verse.', 'Every song needs an ending. Tonight\'s is still being written.'],
    amb: ['♪ la la la ♪', '♪ the goose was gold... ♪'] });
  npc({ id: 'basil', name: 'Sir Basil', title: 'Sleeping guest', ...inB(I, 1, -5.3, -2.75, 0), y: V.inn.localY(0, V.inn.levels[1] + 0.72, 0).y, pose: 'lie', lieYaw: 0,
    look: { skin: 0xe8b894, hair: 0x8a6a3a, beard: 'mustache', shirt: 0xd8d0c0, sleeve: 0xd8d0c0, pants: 0x5a4a8a, boots: 0x5a4a8a },
    lines: ['Zzz... five more minutes... the dragon can wait...', '...mmf... festival cider... never again...'], amb: ['Zzz...'] });
  npc({ id: 'quill', name: 'Quill', title: 'Travelling scribe', ...inB(I, 1, 3.1, 0.4, 0), pose: 'sit', sitY: 0.47, act: 'write',
    look: { skin: 0xc89070, hair: 0x1a1210, hairStyle: 'short', shirt: 0x2a4a5a, pants: 0x3a3a3a, item: 'quill' },
    lines: ['Writing to my sister about Emberwick. She\'ll never believe me.', 'Room three has the best view. Of the stairwell, mostly.'] });
  const hilda = npc({ id: 'hilda', name: 'Hilda', title: 'Blacksmith', ...inB(F, 0, 3.2, -0.05, PI), act: 'hammer',
    look: { skin: 0xd09878, hair: 0x2a1a12, hairStyle: 'braids', build: 'stout', shirt: 0x6a4a3a, sleeve: 0xd09878, apron: 0x3a2a1e, pants: 0x3a3028, item: 'hammer' },
    lines: ['Mind the sparks. They don\'t mind you.', 'That forge has burned nine years straight. I\'m not letting it go out for a festival.', 'Your dwarf keeps eyeing my anvil. Tell him it\'s not for sale.'], amb: ['*CLANG*', '*CLANG*'] });
  hilda.onStrike = () => { const p = V.smithy.localY(3.2, 0.95, -0.85); burst(p.x, p.y, p.z, 14); };
  npc({ id: 'orrin', name: 'Archmage Orrin', title: 'Wizard', ...inB(T, 2, 0.7, -0.9, -PI * 0.75), act: 'read',
    look: { skin: 0xe0b898, hair: 0xe8e8f0, beard: 'long', beardC: 0xf0f0f4, build: 'tall', shirt: 0x3a2a6a, sleeve: 0x3a2a6a, dress: 0x2a1e5a, hat: 'wizard', hatC: 0x3a2a7a, item: 'book', boots: 0x2a1e3a },
    lines: ['A visitor who climbed all three floors! Notice how each floor above you tucks itself away until you arrive? Simple courtesy.', 'I have a hat for every occasion. Several, for some.', 'The stars over Emberwick are worth the climb.', 'My undercroft lies beneath the lab. Mind the circle, and do not, under any circumstances, open the cage.'] });
  npc({ id: 'pell', name: 'Pell', title: 'Apprentice', ...inB(T, 0, 0.35, 0.5, PI), act: 'stir',
    look: { skin: 0xe8c0a0, hair: 0xd8a040, hairStyle: 'short', build: 'slim', shirt: 0x4a6a8a, sleeve: 0x4a6a8a, dress: 0x3a4a6a, item: 'ladle' },
    lines: ['Don\'t touch the green one. Or the purple one. Actually, don\'t touch anything.', 'Master Orrin is upstairs. Two flights. He says the climb is good for wizards.', 'The stairs going down? The undercroft. I\'m not allowed. You probably aren\'t either. ...Go on, then.'], amb: ['*blub blub*'] });
  npc({ id: 'tobias', name: 'Tobias', title: 'Provisioner', ...inB(S, 0, 1.45, -1.4, PI / 2),
    look: { skin: 0xe0b08a, hair: 0x5a5a5a, hairStyle: 'short', beard: 'mustache', beardC: 0x6a6a6a, build: 'stout', shirt: 0x8a6a3a, sleeve: 0xe8dcc8, apron: 0x3a5a6a, pants: 0x3a3a3a },
    lines: ['Tobias & Daughters: rope, lamp oil, pumpkin seeds and potions of questionable origin.', 'My girls run things upstairs. I just count the coppers.'] });
  npc({ id: 'wren', name: 'Wren', title: 'Seamstress', ...inB(S, 1, 1.3, -3.4, PI / 4), pose: 'sit', sitY: 0.52, act: 'knit',
    look: { skin: 0xe8c0a0, hair: 0x6a3a1e, hairStyle: 'braids', build: 'slim', shirt: 0x8a3a3a, sleeve: 0xe8dcc8, dress: 0x6a2a2a, item: 'needles' },
    lines: ['Sewing festival banners. Twelve down, forty to go.', 'Papa says the lamps keep the gloam out of the village.'] });
  npc({ id: 'mira', name: 'Mira', title: 'Baker', ...inB(K, 0, -2.2, 0.85, 0),
    look: { skin: 0xc8906a, hair: 0x2a1a12, hairStyle: 'bun', build: 'stout', shirt: 0xe8dcc8, sleeve: 0xe8dcc8, dress: 0x8a5a2a, apron: 0xf4efe4, hat: 'chef' },
    lines: ['Pumpkin loaf, fresh from the oven! Careful, it\'s hotter than gossip.', 'I\'ve been baking since before dawn. The oven never sleeps, so neither do I.'], amb: ['Fresh bread!', 'Pumpkin loaf!'] });
  npc({ id: 'agnes', name: 'Sister Agnes', title: 'Chapel keeper', ...inB(C, 0, 1.3, -5.4, 0), y: C.localY(0, C.levels[0] + 0.3, 0).y, act: 'candle',
    look: { skin: 0xe8c0a0, hair: 0x5a3a2a, dress: 0x2a2a3a, shirt: 0x2a2a3a, sleeve: 0x2a2a3a, hat: 'veil', hatC: 0x2a2a3a, item: 'candle' },
    lines: ['Light a candle for the harvest, traveller. The Harvest Moon rises tonight.', 'The windows glow after sundown. Come back when the lanterns are lit.'] });
  npc({ id: 'tamsin', name: 'Tamsin', title: 'Villager', ...inB(C, 0, 2.3, -1.65, PI), pose: 'sit', sitY: 0.47, act: 'pray',
    look: { skin: 0xd8a888, hair: 0x8a5a2a, hairStyle: 'long', shirt: 0x5a7a4a, dress: 0x4a5a3a, hat: 'kerchief', hatC: 0x8a3a3a },
    lines: ['...and bless the bakers, and the brewers, and whoever keeps fixing the fountain...'] });
  npc({ id: 'bess', name: 'Old Bess', title: 'Weaver', ...inB(W, 0, -1.75, 0.95, -PI / 2 + 0.35), pose: 'sit', sitY: 0.52, act: 'knit',
    look: { skin: 0xe0b8a0, hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x6a4a6a, sleeve: 0x6a4a6a, dress: 0x4a3a5a, hat: 'kerchief', hatC: 0xa86a8a, item: 'needles' },
    lines: ['Sit, sit. Mind the cat. There\'s always a cat.', 'Fifty years at that loom. My fingers know the pattern better than I do.'] });
  npc({ id: 'rook', name: 'Captain Rook', title: 'Town guard', x: -11, z: 4.4, face: -PI / 2, act: 'spear', mode: 'patrol', wp: [[-11, 4.4], [-27, 7.0], [-38, 8.0], [-27, 7.0]],
    look: { skin: 0xd8a080, hair: 0x2a2a2a, beard: 'mustache', shirt: 0x7a2a22, mail: true, pants: 0x3a3028, hat: 'helmet', item: 'spear' },
    lines: ['Keep your companions close after dark, traveller.', 'There\'s a troll asleep in the cave up on the mountain. Grumblethorn. Snores like a rockslide. Let him lie.', 'Quiet patrol. Lost goats, loud bards, a missing sheep. The usual.'], amb: ['Evening.', 'Move along.'] });
  const kidLook = (h: number, s: string, d: number): ActorLook => ({ skin: 0xe8c0a0, hair: h, hairStyle: s, build: 'child', shirt: d, pants: 0x4a3a2e, dress: s === 'braids' ? d : undefined });
  npc({ id: 'pip', name: 'Pip', title: 'Village kid', x: 4, z: 0, mode: 'circle', circle: { x: 0, z: 0, r: 4.1, sp: 2.9, a: 0 }, look: kidLook(0xd8a040, 'short', 0x3a6a8a), lines: ['You can\'t catch us!', 'Nell cheats. Don\'t tell her I said that.'], amb: ['Can\'t catch me!', 'Tag!'] });
  npc({ id: 'nell', name: 'Nell', title: 'Village kid', x: -4, z: 0, mode: 'circle', circle: { x: 0, z: 0, r: 4.1, sp: 2.9, a: 0.9 }, look: kidLook(0x6a3a1e, 'braids', 0x8a3a5a), lines: ['Tag! You\'re it!', 'The lanterns come on at dusk. It\'s the best bit.'], amb: ['You\'re it!', 'Wait up!'] });
  const stallP = [-5.6, 5.2], sd = Math.hypot(...stallP);
  npc({ id: 'greta', name: 'Greta', title: 'Grocer', x: stallP[0] * (sd + 0.45) / sd, z: stallP[1] * (sd + 0.45) / sd, face: Math.atan2(-stallP[0], -stallP[1]),
    look: { skin: 0xd8a888, hair: 0x8a6a4a, hairStyle: 'bun', build: 'stout', shirt: 0x6a8a4a, dress: 0x5a4a3a, apron: 0xe8dcc8, hat: 'kerchief', hatC: 0xb83a30 },
    lines: ['Apples! Three for a copper! Pumpkins, two for a smile!', 'Best view of the lanterns is right here by the fountain.'], amb: ['Apples! Three for a copper!', 'Fresh pumpkins!'] });
  npc({ id: 'wil', name: 'Farmer Wil', title: 'Pumpkin grower', x: -26.3, z: 21.6, face: -2.4, act: 'carry',
    look: { skin: 0xc89070, hair: 0x6a5a4a, beard: 'full', shirt: 0x8a8a5a, pants: 0x5a4a3a, hat: 'straw', item: 'pitchfork' },
    lines: ['Biggest pumpkin contest is tomorrow. Mine\'s the one I\'m not telling you about.', 'Something\'s been stealing my pumpkins. Big footprints. VERY big footprints, heading up the mountain.', 'That scarecrow\'s name is Gerald. He\'s doing his best.'] });
  npc({ id: 'ned', name: 'Ned', title: 'Fisherman', x: 43.7, z: 28, y: DOCK.y, face: PI / 2, pose: 'sit', sitY: 0.12, act: 'fish',
    look: { skin: 0xc89070, hair: 0x5a5a5a, beard: 'full', beardC: 0x7a7a7a, shirt: 0x3a5a6a, pants: 0x4a4a3a, hat: 'cap', hatC: 0x2a3a4a, item: 'rod' },
    lines: ['Shh. You\'ll scare the fish. And the fish are already very nervous.', 'Caught a boot this morning. Left boot. Still waiting on the right one.'], amb: ['Bite... bite... no.'] });
  npc({ id: 'hob', name: 'Hob', title: 'Villager', x: 5.5, z: 8.0, mode: 'patrol', wp: [[5.5, 8.0], [11.6, 11.0], [14.6, 14.8], [11.6, 11.0]], act: 'carry',
    look: { skin: 0xe0b08a, hair: 0x3a2a1e, shirt: 0x8a6a2a, pants: 0x4a3a2e, hat: 'cap', hatC: 0x5a3a2a, item: 'basket' },
    lines: ['Off to Mira\'s for a pumpkin loaf. Don\'t tell my wife.', 'Have you seen the windmill across the river? Lovely at sunset.'] });
  npc({ id: 'thom', name: 'Elder Thom', title: 'Village elder', x: -8.4, z: -4.0, face: Math.atan2(-0.8, -0.6),
    look: { skin: 0xe0b8a0, hair: 0xe8e4dc, hairStyle: 'bald', beard: 'full', beardC: 0xf0ece4, shirt: 0x4a3a5a, dress: 0x3a2a4a, cloak: 0x6a2a2a },
    lines: ['Festival notice: lanterns lit at dusk, pie judging at noon, and absolutely no more goat races.', 'And will somebody please ask whoever is snoring under the mountain to keep it down during the speeches.', 'Welcome to Emberwick, traveller. Wander where you like. Every door is open for the Harvest Festival.'] });
}

function spawnAnimals(): void {
  for (let i = 0; i < 6; i++) { const a = makeAnimal('chicken'); a.x = rnd(-13.8, -8.2); a.z = rnd(25.2, 29.8); a.ry = rnd(0, TAU); a.area = [-14, 24.9, -8.0, 30.1]; a.t = rnd(0, 5); }
  for (let i = 0; i < 5; i++) { const a = makeAnimal('sheep'); a.x = rnd(72, 82); a.z = rnd(-4, 4); a.ry = rnd(0, TAU); a.area = [71, -5, 83, 5]; a.t = rnd(0, 5); }
  for (let i = 0; i < 4; i++) { const a = makeAnimal('duck'); a.orbit = { x: POND.x, z: POND.z, r: rnd(2.0, 4.5), sp: rnd(0.25, 0.4) * (R() < 0.5 ? 1 : -1), a: rnd(0, TAU) }; }
  const dog = makeAnimal('dog'); dog.chase = true; dog.x = 3; dog.z = 3;
  const cat1 = makeAnimal('cat'); { const p = V.inn.localY(-5.5, V.inn.levels[0], -1.2); cat1.x = p.x; cat1.z = p.z; cat1.y = p.y; cat1.ry = 1.2; cat1.b = V.inn; cat1.f = 0; cat1.sleep = true; }
  const cat2 = makeAnimal('cat'); { const p = V.store.localY(-3.0, V.store.levels[1] + 0.62, -3.3); cat2.x = p.x; cat2.z = p.z; cat2.y = p.y; cat2.ry = 0.4; cat2.b = V.store; cat2.f = 1; cat2.sleep = true; }
  const cat3 = makeAnimal('cat'); { const p = V.weaver.localY(-2.3, V.weaver.levels[0], -0.4); cat3.x = p.x; cat3.z = p.z; cat3.y = p.y; cat3.ry = 2.2; cat3.b = V.weaver; cat3.f = 0; cat3.sleep = true; }
}
