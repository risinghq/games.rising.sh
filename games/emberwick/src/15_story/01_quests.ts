
// ---- quests ------------------------------------------------------------------------------------------------
// stage: { short, text, log (what the journal remembers once you've moved on), at() -> {x, z, ug} }
const at = (x: number, z: number, ug = false): StoryPoint => ({ x, z, ug });
const atC = (id: StoryID): StoryQuestAt => () => { const c = N(id); return c && !c.away ? at(c.x, c.z, c.ug) : null; };
const atF = (id: StoryID): StoryQuestAt => () => { const f: StoryFire | undefined = fireById(id); return f ? at(f.x, f.z, f.ug) : null; };
const QUESTS: Record<string, StoryQuest> = {
  main: { title: 'The Long Night', stages: [
    { short: 'Harvest Eve', text: 'The Harvest festival is about to begin. Find Elder Thom in the village square.', log: 'Arrived in Emberwick for the Harvest festival.', at: atC('thom') },
    { short: 'The Warm Lantern', text: 'The Hearthstone is gone, and so is the wizard Orrin. His apprentice Pell wants you in the tower.', log: 'The Hearthstone was stolen. Without it, every fire in Emberwick dies at midnight.', at: () => at(-30, -24.6) },
    { short: 'Fill the Lantern', text: 'Orrin left you a lantern. Hold it to the fire under Pell’s cauldron and draw its flame (F).', log: 'Orrin left a lantern for “a stranger who walks with a dwarf and an elf”. It lit for you.', at: atF('cauldron') },
    { short: 'The Empty Cradle', text: 'Go down to Orrin’s undercroft beneath the tower. Kindle the cold candles beside the empty cradle (F).', log: 'Pell says candles remember.', at: () => UG.zone === 'vault' ? atF('vault')() : CUT.b === V.tower ? ((p: [number, number]) => at(p[0], p[1]))(V.tower.local(-2.55, 0)) : at(-30, -24.6) },
    { short: 'What Orrin Did', text: 'The candles remembered: Orrin took the Hearthstone himself. Tell Elder Thom.', log: 'Orrin took the Hearthstone himself. “Forgive me, Thom. Not this year.”', at: atC('thom') },
    { short: 'Forge-fire', text: 'Captain Rook says you’ll want fire with teeth before dark. Draw flame from Hilda’s forge, then talk to Hilda.', log: 'Thom asked us to find Orrin before midnight.', at: () => fireLit('forge') && !G.spells.flare ? atF('forge')() : atC('hilda')() },
    { short: 'The West Road', text: 'Orrin walked the west road toward the Barrow Downs every evening this week. Find where he camped, and kindle his campfire.', log: 'Hilda put forge-fire in Brakka’s axe, and gave us a spark of her hearth.', at: atF('camp_orrin') },
    { short: 'The Kindling Stones', text: () => `Light the seven stone braziers of the Kindling Stones in the right order to open the founders' barrow. The altar holds a clue${G.spells.reveal ? ' — Reveal (3) will show it' : ' that only candle-light (Reveal) can show: draw from any old candle first'}.`, log: 'At Orrin’s camp the fire showed him meeting a tall elf with a staff. Elowen.', at: () => at(REG.circle.x, REG.circle.z) },
    { short: 'The Founders’ Barrow', text: 'The stones have opened the founders’ barrow. Go down to the founders and kindle the candles on Ada’s tomb.', log: 'The Kindling Stones answered. The barrow stands open.', at: () => UG.zone === 'crypt' && UGP.adaTomb ? at(UGP.adaTomb.x, UGP.adaTomb.z, true) : at(SITES.barrowDoor.x + 2, SITES.barrowDoor.z) },
    { short: 'Elowen', text: 'Elowen wants to talk, away from the dead. Leave the barrow.', log: 'Ada Emberwick cut the Hearthstone from the heart of the Wood. Every Kindler since has paid for it with their warmth.', at: () => at(SITES.barrowDoor.x + 3, SITES.barrowDoor.z) },
    { short: 'Mother Hesk', text: 'Orrin went into the Gloamwood, whose path is warded with wisp-lamps. Mother Hesk, out in the Wisp Fen, knows how to catch a wisp.', log: 'Elowen is of the Wood. She brought us here for its heart.', at: atC('hesk') },
    { short: 'Catch a Wisp', text: 'Stand still near a wisp over the fen pools and let it come to your lantern. Then draw its flame (F).', log: 'Mother Hesk: wisps come to warm things that hold still.', at: () => { const w = nearestWispFire(); return w ? at(w.x, w.z) : null; } },
    { short: 'The Gloamwood', text: () => { const n = LAMPS.filter((l) => l.lit).length; return `Follow the old path into the Gloamwood, north of the mill. Light its wisp-lamps with Wisp (4) — ${n}/${LAMPS.length} lit — and burn the brambles with Flare (2).`; }, log: 'We learned to send a wisp ahead of us.', at: () => { const l = LAMPS.find((l2) => !l2.lit); if (l && Math.hypot(player.x - SITES.hollow.x, player.z - SITES.hollow.z) > 30) return at(l.x, l.z); return at(SITES.hollow.x, SITES.hollow.z); } },
    { short: 'The Hollow', text: () => `The Hollow is a knot of the Wood’s grief, wrapped around Orrin. Kindle its four cold braziers (${SITES.hollow.braziers.filter((f) => f.lit).length}/4) to burn away its shroud, then strike with Flare.`, log: 'In the heart of the Gloamwood, the Hollow rose.', at: () => { const b = SITES.hollow.braziers.find((f) => !f.lit); return b ? at(b.x, b.z) : at(SITES.hollow.x, SITES.hollow.z); } },
    { short: 'Before Midnight', text: () => `Midnight is coming. A new fire will need sparks freely given — you carry ${G.sparks.length} of ${SPARK_TOTAL} (seven would be plenty). The village is waiting on the Long Field in the Southfields: talk to anyone there, then join Thom at the bonfire when you're ready.`, log: 'We freed Orrin. The heart of the Wood is in your lantern.', at: () => near(SITES.sheaf.x, SITES.sheaf.z, 18) ? at(SITES.bonfire.x - 1.7, SITES.bonfire.z + 0.8) : at(SITES.sheaf.x + 15.5, SITES.sheaf.z - 3) },
    { short: 'The Long Field', text: 'The whole village is on the Long Field, and the Wood has come for its heart.', log: 'At midnight, on the Long Field, the Wood came for its heart.', at: () => at(SITES.sheaf.x, SITES.sheaf.z) },
    { short: 'Midnight', text: 'Hold on until midnight.', log: 'The year turned.', at: null },
    { short: 'Morning', text: 'The long night is over.', log: '', done: true, at: null },
  ] },
  oven: { side: true, title: 'A Cold Oven', stages: [
    { text: 'Mira’s oven went out when she ran to the square, for the first time in twenty years. Kindle it.', at: atF('oven') },
    { text: () => `Mira’s oven is warm again. Go and tell her${q('main') >= 14 ? ' — she’s with everyone on the Long Field' : ''}.`, at: atC('mira') },
    { text: 'Mira’s oven is warm again.', done: true, log: 'Mira’s oven, warm again.' },
  ] },
  basil: { side: true, title: 'The Sleeping Knight', stages: [
    { text: 'Sir Basil has slept upstairs at the Gilded Goose since noon, and his grate has gone cold. Marta wants it lit.', at: atF('grate_basil') },
    { text: 'The grate is lit and Sir Basil is awake. Tell Marta.', at: atC('marta') },
    { text: 'Sir Basil is awake, warm and very confused.', done: true },
  ] },
  shrine: { side: true, title: 'A Light for Travellers', stages: [
    { text: 'Sister Agnes asks you to carry a flame to the travellers’ shrine at the crossroads, south of the Long Field, so anyone walking home tonight has a light.', at: atF('shrine') },
    { text: 'The shrine is lit. Tell Sister Agnes.', at: atC('agnes') },
    { text: 'The travellers’ shrine burns at the crossroads.', done: true },
  ] },
  pumpkins: { side: true, title: 'The Three Berthas', stages: [
    { text: 'Farmer Wil’s prize pumpkins are gone and Rook blames the troll. Look around Wil’s farm in the Southfields — his hearth went cold while he was out searching.', at: atF('hearth_farm') },
    { text: 'Wil’s hearth remembered two small thieves in very big boots. They rolled the pumpkins toward the old barn.', at: () => SITES.stash ? at(SITES.stash.x, SITES.stash.z) : null },
    { text: () => `The Berthas are hidden under the hay in the barn. Have a word with Pip and Nell ${q('main') >= 14 ? 'on the Long Field' : 'in the village square'}.`, at: atC('pip') },
    { text: 'Tell Farmer Wil where his pumpkins are.', at: atC('wil') },
    { text: 'The Three Berthas are home.', done: true },
  ] },
  watch: { side: true, title: 'The North Watch', stages: [
    { text: 'Captain Rook is holding the North Watch on the cave road alone. Help him.', at: atC('rook') },
    { text: 'Hold the watch until the gloam break.', at: atC('rook') },
    { text: () => `Light the four hill beacons so the watch can see the gloam coming: ${['heath', 'meadow', 'gloamridge', 'westridge'].filter((b) => fireLit('bc_' + b)).length}/4 lit.`, at: () => { let best: StoryFire | null = null, bd = 1e9; for (const b of ['heath', 'meadow', 'gloamridge', 'westridge']) { const f: StoryFire = fireById('bc_' + b)!; if (!f.lit) { const d = Math.hypot(f.x - player.x, f.z - player.z); if (d < bd) { bd = d; best = f; } } } return best ? at(best.x, best.z) : null; } },
    { text: 'All four beacons burn. Tell Captain Rook.', at: atC('rook') },
    { text: 'The beacons burn on the hills.', done: true },
  ] },
  toad: { side: true, title: 'Bartholomew', stages: [
    { text: 'Bartholomew, Mother Hesk’s toad, is sulking on an island in the west of the fen. Send a wisp to the old stepping stones to raise them.', at: () => at(SITES.toadIsle.x, SITES.toadIsle.z) },
    { text: 'Carry Bartholomew home to Mother Hesk.', at: atC('hesk') },
    { text: 'Bartholomew is home, and still offended.', done: true },
  ] },
  cat: { side: true, title: 'There’s Always a Cat', stages: [
    { text: 'Old Bess’s cat Smudge hasn’t come home. Ned the fisherman might have seen him.', at: atC('ned') },
    { text: 'Ned saw a cat on a little island at the end of the old boardwalk in the fen, where the planks have rotted. Wisp-stones might bridge the gap.', at: () => at(SITES.catIsle.x, SITES.catIsle.z) },
    { text: 'Carry Smudge home to Old Bess.', at: atC('bess') },
    { text: 'Smudge is home, by the fire, as if he never left.', done: true },
  ] },
  troll: { side: true, title: 'The Troll Did It?', stages: [
    { text: 'Everyone blames Grumblethorn the troll. His cave is up the cave road north of the village. Hear his side — gently.', at: () => UG.zone === 'cave' ? atF('troll_fire')() : at(MOUTH.x, MOUTH.z + 4) },
    { text: 'Grumblethorn’s fire has gone out. Trolls sleep deeper in the cold. Kindle it.', at: () => UG.zone === 'cave' ? atF('troll_fire')() : at(MOUTH.x, MOUTH.z + 4) },
    { text: 'The fire is lit. Wake Grumblethorn.', at: () => UG.zone === 'cave' && UGP.troll ? at(UGP.troll.x, UGP.troll.z + 3.4, true) : at(MOUTH.x, MOUTH.z + 4) },
    { text: 'Grumblethorn has guarded the high pass for three hundred years. He’ll come down at midnight.', done: true },
  ] },
  tunnel: { side: true, title: 'The North Tunnel', stages: [
    { text: 'Nettle the smuggler left a sack on the far side of the north tunnel when the roof came down. A flare might shift the rubble.', at: () => UG.zone ? at(UGP.collapse[0], UGP.collapse[1], true) : at(-4.5, -15.6) },
    { text: 'The way is clear. Fetch Nettle’s sack.', at: () => UG.zone ? at(UGP.nettleSack.x, UGP.nettleSack.z, true) : at(-4.5, -15.6) },
    { text: 'Bring Nettle her sack. She’s in the smugglers’ den, through the Gilded Goose’s cellar.', at: () => UG.zone ? atC('nettle')() : at(-4.5, -15.6) },   // on the surface, point at the Goose's door
    { text: 'Nettle has her sack back.', done: true },
  ] },
};
const SPARK_NAMES: Record<string, string> = {
  hilda: 'Hilda’s forge-spark', mira: 'Mira’s oven-spark', marta: 'the Goose’s hearth-spark', agnes: 'the chapel’s candle-spark', wil: 'Wil’s hearth-spark',
  twins: 'Pip and Nell’s sparkler', rook: 'the watch-fire’s spark', hesk: 'Hesk’s cauldron-spark', bess: 'Bess’s hearth-spark', troll: 'Grumblethorn’s belly-ember',
};
const HATS: StoryItem[] = [
  { id: 'thinking', name: 'The Thinking Hat', note: 'smells faintly of worry and toast' },
  { id: 'invisible', name: 'The Invisible Hat', note: 'only there if you look properly' },
  { id: 'camping', name: 'The Camping Hat', note: 'a pocket for biscuits; no biscuits' },
  { id: 'visiting', name: 'The Visiting Hat', note: 'for calling on the dead politely' },
  { id: 'garden', name: 'The Gardening Hat', note: 'Gerald the scarecrow looks colder without it' },
  { id: 'disguise', name: 'The Disguise Hat', note: 'a false beard is sewn inside' },
  { id: 'diplomacy', name: 'The Hat of Diplomacy', note: 'it has tooth marks' },
  { id: 'worry1', name: 'The First Hat of Worry', note: 'still cold from the Hollow' },
  { id: 'worry2', name: 'The Second Hat of Worry', note: 'even colder' },
  { id: 'worry3', name: 'The Third Hat of Worry', note: 'never trust a man with more than three hats' },
];
const ITEMS: Record<string, StoryItem> = {
  toad: { name: 'Bartholomew', note: 'a toad of enormous dignity' },
  cat: { name: 'Smudge', note: 'purring like a kettle' },
  sack: { name: 'Nettle’s sack', note: 'clinks; best not to ask' },
  heart: { name: 'The heart of the Wood', note: 'it beats, very slowly, in your lantern' },
};
function giveHat(id: StoryID): void {
  if (G.hats.includes(id)) return;
  G.hats.push(id);
  G.flameMax += 1; G.flame = Math.min(G.flameMax, G.flame + 1);
  const H = HATS.find((h) => h.id === id); if (!H) return;
  UI.toast(`Orrin’s hat (${G.hats.length}/${HATS.length})`, `${H.name} — ${H.note}. Your lantern holds a little more flame.`, 'spark');
  hideHat(id);
  saveGame();
}
