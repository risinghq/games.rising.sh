
// ---- act one: the village at dusk ---------------------------------------------------------------------------------
async function sceneOpening(): Promise<void> {
  await cutscene('opening', async () => {
    UI.fade(1, 0);
    TIME.h = 17.3;
    partyNear(-3.6, -14.4, 0.1);
    await wait(0.5);
    await fadeIn(1.6);
    UI.showBanner('Emberwick', 'Harvest Eve');
    await say(BR(), `That cider was everything they promised. I can't feel my teeth.`);
    await say(EL(), `The Elder lights the festival lanterns at dusk. We should be in the square.`);
    await say(BR(), `You said that about the cider.`);
    await say(EL(), `And was I wrong?`);
  });
  qSet('main', 0);
  UI.toast('How to play', IS_TOUCH ? 'Drag anywhere to walk, or tap where you want to go. Tap people and fires to talk and kindle, or use the F button. Spells are the round buttons.' : 'Walk with W A S D (or click the ground). Talk and use things with F. Turn the view with Q and E.', 'info', 7);
}
async function sceneAlarm(): Promise<void> {
  if (q('main') !== 0 || SCENE.active) return;
  const thom = N('thom')!, pell = N('pell')!, rook = N('rook')!;
  await cutscene('alarm', async () => {
    if (Math.hypot(player.x - thom.x, player.z - thom.z) > 3) await walkTo(player, thom.x + 1.6, thom.z - 1.8, { speed: 3.2 });
    face(player, thom); face(thom, player);
    camFocus((player.x + thom.x) / 2, thom.y + 1.1, (player.z + thom.z) / 2, 15);
    await say(thom, `Travellers! Welcome to Emberwick, on the best night of the year.`);
    await say(thom, `At dusk we light the lanterns from the Hearthstone, and at midnight, on the Long Field, every fire in the vale is lit anew from it. You've come on the right night.`);
    await say(BR(), `Is there food at this lighting?`);
    await say(thom, `There is a great deal of food at this lighting.`);
    putAt(pell, -16, -14, 0.8); putAt(rook, -14.5, 2, PI * 0.6, { act: 'spear' });
    AUDIO.bell?.(3);
    await say(pell, `ELDER! Elder Thom!`);
    walkTo(rook, thom.x - 2.0, thom.z - 0.4, { speed: 3 });
    await walkTo(pell, thom.x - 0.6, thom.z - 2.1, { speed: 5 });
    face(pell, thom); face(thom, pell); face(rook, thom);
    await say(pell, `The Hearthstone — the cradle's empty! It's gone! And Master Orrin's gone, his bed's not been slept in, and the cage is… well, the cage is fine, Fizzwick's still in it, but—`);
    await say(thom, `Gone? Gone where? Pell. Breathe.`);
    await say(rook, `I'll tell you where. Wil's prize pumpkins went missing last night, and there are footprints the size of washtubs all up the cave road. Troll.`);
    thom.act = 'shiver';
    await say(thom, `…Without the Hearthstone there's no Kindling. At midnight every fire in Emberwick goes out. And none of them will light again.`);
    await say(BR(), `Won't light? Fire's fire. You strike a flint—`);
    await say(thom, `Not in this vale, Master Dwarf. For three hundred years every flame here has been the Hearthstone's child. When the year turns, it calls them home. And they go.`);
    await say(EL(), `…So it is true.`);
    await say(rook, `I'm taking the watch up the cave road. If that troll's got it, I'll—`);
    await say(thom, `Gently, Captain. Nobody goes into that cave with a spear.`);
    face(pell, player);
    await say(pell, `You… you're the travellers? A dwarf and an elf? Master Orrin left something. For you, I think. Please — come to the tower.`);
    walkTo(pell, -24, -19, { speed: 4 });
    await say('nar', `Pell hurries off toward Orrin's tower, at the north-west corner of the village.`);
  });
  goHome(pell); goHome(rook); thom.act = 'shiver';
  qSet('main', 1);
  qSet('troll', 0);
}
async function sceneLantern(): Promise<void> {
  const pell = N('pell')!;
  await cutscene('lantern', async () => {
    face(pell, player);
    await say(pell, `He left it on his workbench, with a note. Here.`);
    await say('nar', `“For the stranger who walks with a dwarf and an elf. If it lights in your hand, you are the one I wrote to. If it doesn't, Pell, give it to the next one. And feed Fizzwick. —O.”`);
    await say(pell, `He never said who. Or why. He never says why.`);
    G.flags.lantern = true; giveLantern(); UI.buildSpellbar();
    await say('nar', `The lantern is old brass and older glass, and it is cold. But when your hand closes on the handle, something in it stirs, like a cat that has heard its name.`);
    await say(pell, `It's a wick-lantern. It drinks fire. It never once lit for me, in four years.`);
    await say(pell, `Try the fire under my cauldron. Hold it close and… want it. That's all he ever told me.`);
    await say(BR(), `You're very calm about the magic lantern.`);
    await say(EL(), `I am calm about most things.`);
  });
  qSet('main', 2);
  UI.toast('Your lantern', 'Stand by a fire and press F to draw its flame. Every kind of fire teaches the lantern something.', 'info', 6);
}
async function sceneLit(): Promise<void> {
  const pell = N('pell')!;
  await cutscene('lit', async () => {
    await say(pell, `It… it LIT. Oh. Oh, he was right about you.`);
    await say(pell, `The undercroft — the cradle's down there, under us. There were candles burning beside it when it happened. Master always says candles remember. If you lit them again…`);
    await say(EL(), `Hearth-flame mends. If the cold ever gets into you, your lantern can drive it out again.`);
  });
  qSet('main', 3);
}
MEMORIES.inn = {
  async play(f: StoryFire): Promise<void> {
    const I = V.inn, p1: StoryXYZ = I.localY(-4.9, I.levels[0], -0.4), p2: StoryXYZ = I.localY(-4.7, I.levels[0], 1.5);
    const th: StoryCharacter = makeEcho({ id: 'e_thom', name: 'Thom', title: 'a memory', look: echoLook('thom'), x: p1.x, z: p1.z, y: p1.y, b: I, f: 0 });
    const or: StoryCharacter = makeEcho({ id: 'e_orrin', name: 'Orrin', title: 'a memory', look: echoLook('orrin'), x: p2.x, z: p2.z, y: p2.y, b: I, f: 0 });
    face(th, f); th.act = 'warm'; face(or, th);
    camFocus((p1.x + p2.x) / 2, p1.y + 1.2, (p1.z + p2.z) / 2, 11);
    await wait(0.6);
    await say(or, `Eleven Kindlings, Thom. Look at your hands.`);
    await say(th, `They're old hands, Orrin. Old hands are cold. That's all it is.`);
    await say(or, `Maud did seven. Her father did four. Ada didn't finish one.`);
    await say(th, `Then I'm doing better than Ada. Pour me another.`);
    await say(or, `Let somebody else carry it this year. Let ME carry it.`);
    await say(th, `You? You'd leave it in a hat.`);
    await say(or, `…That is a fair point, and I resent it.`);
    await wait(0.4);
    removeEcho(th); removeEcho(or);
  },
  async after(): Promise<void> { await say(BR(), `Kindlings. Cold hands. I'm starting to think this festival has a catch.`); },
};
MEMORIES.vault = {
  async play(): Promise<void> {
    const T = V.tower, c = T.local(0.75, 0.2), y: number = UGP.VY, door = T.local(3.4, 0);
    const or: StoryCharacter = makeEcho({ id: 'e_orrin', name: 'Orrin', title: 'a memory', look: echoLook('orrin'), x: c[0] - 1.9, z: c[1] + 1.1, y, ug: true });
    camFocus(c[0], y + 1.1, c[1], 10);
    await wait(0.5);
    await walkTo(or, c[0] - 0.6, c[1] + 0.35, { speed: 1.1 });
    face(or, { x: c[0], z: c[1] });
    await say(or, `There you are. Three hundred years in a box, and still warm.`);
    const h = heartMesh(); h.position.set(0, -0.68, 0.12); or.rig!.armR.add(h); or.act = 'point';
    await say(or, `Forgive me, Thom. Not this year. Not you.`);
    or.act = null; h.removeFromParent();
    await say('nar', `He wraps the glowing coal in a cloth and stows it in his satchel. He takes a hat from the shelf and puts it on. Then a second hat, on top of the first. Then, after some thought, a third.`);
    await say(or, `Not a word, Fizz.`);
    await walkTo(or, door[0], door[1], { speed: 1.7 });
    removeEcho(or);
  },
  async after(): Promise<void> {
    await say(BR(), `The wizard stole his own village's fire.`);
    await say(EL(), `Or carried it away from something.`);
    if (!G.spells.reveal) await say(EL(), `That candle-flame is old, and it saw clearly. Draw from it, and your lantern will learn to see clearly too.`);
    if (q('main') < 4) qSet('main', 4);
  },
};
async function sceneReport(): Promise<void> {
  const thom = N('thom')!, rook = N('rook')!;
  await cutscene('report', async () => {
    face(thom, player);
    await say(thom, `You've been down in the tower. Pell's face says you found something.`);
    await choose(['Orrin took the Hearthstone himself.', 'The candles showed us: Orrin took it.']);
    await say(thom, `Orrin? No. No, he wouldn't…`);
    await say(thom, `…He would. The old fool. He's been at me about it all year.`);
    await say(EL(), `About what?`);
    await say(thom, `About whether I'm too old to carry it. Whether it's too cold a job for an old man.`);
    await say(BR(), `Your hands are shaking.`);
    await say(thom, `It's autumn, Master Dwarf. Everybody's hands are shaking.`);
    await fadeOut(0.7);
    TIME.h = Math.max(TIME.h, 18.7);
    gatherSquare();
    partyNear(2.6, -5.2, -PI * 0.7);
    await wait(0.2);
    await fadeIn(0.9);
    camFocus(0, 1.6, -6.6, 21);
    await say(thom, `Friends. Friends! Listen to me.`);
    await say(thom, `The Hearthstone has been taken out of Emberwick. Not by any troll. By Orrin, for reasons of his own, which I mean to hear from him myself.`);
    await say(thom, `These three are going to find him. Until they do: keep your hearths fed. Light every lamp you own.`);
    await say(thom, `At midnight we gather on the Long Field, as we always have. If the stone comes home, we will have our Kindling. If it doesn't…`);
    await wait(0.9);
    await say(thom, `…then we will be cold together. And that is better than being cold alone.`);
    await say(N('greta')!, `And the gloam, Elder? It's nearly dark.`);
    await say(rook, `The watch will hold the cave road. The rest of you stay inside the lamplight.`);
    face(rook, player);
    await say(rook, `And you. You're going out there with a lantern and good intentions? You'll want fire with teeth. Hilda's forge, east side of the square. Tell her I sent you.`);
    await fadeOut(0.7);
    for (const c of CHARS) if (!PARTY.some((p) => p === c) && c.spawn && !c.echo && c.id !== 'troll' && c.id !== 'orrin') goHome(c);
    thom.act = 'shiver';
    await wait(0.2);
    await fadeIn(0.8);
  });
  qSet('main', 5);
}
const SQUARE_CROWD: [StoryID, number, number][] = [['marta', -5.6, -6.4], ['hilda', -4.4, -9.6], ['mira', -2.5, -10.7], ['agnes', 0.2, -10.9], ['bess', 2.0, -9.8], ['wil', 4.6, -9.9], ['greta', 5.7, -7.0],
  ['pip', -6.2, -8.6], ['nell', 6.8, -9.1], ['tobias', 0.9, -6.6], ['hob', -2.0, -6.0], ['ned', -4.0, -11.6], ['lyle', 3.6, -11.8], ['tamsin', -0.9, -12.6], ['pell', 1.9, -12.5], ['rook', 4.0, -5.6]];
function gatherSquare(): void {
  const thom = N('thom')!;
  putAt(thom, 0, -3.5, PI, { act: null });
  for (const [id, x, z] of SQUARE_CROWD) { const c = N(id); if (c) putAt(c, x, z, Math.atan2(0 - x, -3.5 - z), { act: id === 'rook' ? 'spear' : null }); }
}
async function sceneAxe(): Promise<void> {
  const h = N('hilda')!, br = BR();
  await cutscene('axe', async () => {
    face(h, player);
    await say(h, `Rook sent you. Course he did. And my forge took to your lantern like a cat to a lap. Good.`);
    await say(h, `Now. You, dwarf. That's a fine axe. Dwarf-work. But it's cold iron, and cold iron's no use against cold things. Give it here.`);
    await say(br, `Nobody touches the axe.`);
    await say(h, `Give it here.`);
    await say(br, `…Mind the edge.`);
    await say(h, `Into the coals… and you: give it a breath of that lantern-flame. Just a breath.`);
    const fg: StoryFire = fireById('forge')!;
    MAGIC.core!.getWorldPosition(_lp);
    for (let i = 0; i < 30; i++) { const u = i / 30; PS.a.spawn(lerp(_lp.x, fg.x, u), lerp(_lp.y, fg.y, u) + Math.sin(u * PI) * 0.6, lerp(_lp.z, fg.z, u), 0, 0.3, 0, 0.7, 0.12, 0.02, _pc.set(0xffc060), 1.5, 0, { shape: 2 }); }
    AUDIO.whoosh?.('forge'); burst(fg.x, fg.y + 0.3, fg.z, 40); CAM.shake = 0.4;
    await wait(1.1);
    G.flags.axeKindled = true;
    await say('nar', `The axe comes out of the forge glowing along its edge, and it doesn't stop glowing.`);
    await say(br, `…I think I'm in love.`);
    await say(h, `With the axe, I hope.`);
    await say(h, `One more thing. Old custom: on Harvest Eve you give a spark of your hearth to a friend. It means: if your fire ever goes out, come to mine.`);
    giveSpark('hilda', 'Hilda');
    await say(h, `Sparks don't burn in a lantern. They just remember who gave them. Collect enough and you're never cold anywhere in this valley.`);
    await say(h, `Pell's been telling everyone Orrin walked out the west road every evening this week. Toward the Barrow Downs. Start there.`);
    await say(EL(), `Night is falling. Wayfires stand along the roads; kindle them as you find them, and you can travel between them from your map.`);
  });
  qSet('main', 6);
  if (q('watch') < 0) qSet('watch', 0);
}
