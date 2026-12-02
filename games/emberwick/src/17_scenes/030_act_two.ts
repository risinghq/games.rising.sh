// ---- act two: the vale by night --------------------------------------------------------------------------------------------
MEMORIES.camp = {
  async play(): Promise<void> {
    const C: StoryXYZ = SITES.camp;
    const or: StoryCharacter = makeEcho({
      id: "e_orrin",
      name: "Orrin",
      title: "a memory",
      look: echoLook("orrin"),
      x: C.x - 1.0,
      z: C.z + 0.3,
      y: C.y,
    });
    or.pose = "sit";
    or.sitY = 0.28;
    or.act = "read";
    face(or, C);
    const el: StoryCharacter = makeEcho({
      id: "e_elf",
      name: "A tall stranger",
      title: "a memory",
      look: EL().rig!.look,
      x: C.x + 7,
      z: C.z - 6,
      y: terrainH(C.x + 7, C.z - 6),
    });
    el.act = "staff";
    camFocus(C.x, C.y + 1, C.z, 13);
    await wait(0.6);
    await say(or, `“The fire was never ours.” Ada, you could have been a little less cryptic.`);
    await walkTo(el, C.x + 1.5, C.z - 1.1, { speed: 1.2 });
    or.pose = "stand";
    or.act = null;
    face(el, or);
    face(or, el);
    await say(or, `You came. I half thought I'd dreamed your letters.`);
    await say(el, `The year turns in three nights. Will you do it?`);
    await say(
      or,
      `I've read her stones a hundred times. The words don't change. Yes. I'll take it back, before the Kindling. Before Thom—`,
    );
    await say(el, `And the village?`);
    await say(or, `I'll think of something. I always think of something. Usually it's a hat.`);
    await say(
      or,
      `But I can't carry it into the Wood. Not far. It knows whose heir I am. It needs a wick.`,
    );
    await say(el, `Then I will bring you one.`);
    await wait(0.6);
    removeEcho(or);
    removeEcho(el);
  },
  async after(): Promise<void> {
    const el = EL(),
      br = BR();
    face(br, el);
    face(el, player);
    await say(br, `Tall. Pale. Staff. Talks like a poem.`);
    await say(el, `Yes.`);
    await say(br, `That was you.`);
    await say(el, `Yes.`);
    await say(
      el,
      `I will tell you everything. But not here, by a cold fire, in a hurry. Orrin went to the founders' barrow. Let the founders hear it too.`,
    );
    const i: number = await choose(["Tell us now.", "The barrow, then. But you will tell us."]);
    if (i === 0) {
      await say(
        el,
        `Then a little, now: I knew Orrin. We wrote to each other for a year. I asked him to do this. And I brought you here because he needed you.`,
      );
      await say(br, `Needed us for WHAT?`);
      await say(el, `Not “us”. Please. The barrow.`);
    } else await say(el, `I will. I promise you.`);
    await say(
      el,
      `The barrow is sealed. Orrin wrote that the Kindling Stones open it: the ring of standing stones just south-west of here.`,
    );
    if (q("main") < 7) qSet("main", 7);
  },
};
MEMORIES.farm = {
  async play(): Promise<void> {
    const F = V.farm,
      a: StoryXYZ = F.localY(-1.6, F.levels[0], 2.4),
      b: StoryXYZ = F.localY(-0.4, F.levels[0], 2.7),
      door: StoryXYZ = F.localY(1.6, F.levels[0], 4.6);
    const pip: StoryCharacter = makeEcho({
      id: "e_pip",
      name: "A small thief",
      title: "a memory",
      look: echoLook("pip"),
      x: a.x,
      z: a.z,
      y: a.y,
      b: F,
      f: 0,
    });
    const nell: StoryCharacter = makeEcho({
      id: "e_nell",
      name: "Another small thief",
      title: "a memory",
      look: echoLook("nell"),
      x: b.x,
      z: b.z,
      y: b.y,
      b: F,
      f: 0,
    });
    camFocus((a.x + b.x) / 2, a.y + 0.9, (a.z + b.z) / 2, 10);
    await wait(0.5);
    await say(nell, `Shh! He'll hear!`);
    await say(pip, `He's not here, he's out looking for them. That's the POINT.`);
    await say(nell, `Dad's old boots. Stomp, stomp. Everyone'll think it's the troll.`);
    await say(pip, `Bertha's too heavy. Get Big Bertha's other end.`);
    await say(nell, `Which one's Big Bertha?`);
    await say(pip, `The BIG one.`);
    walkTo(nell, door.x, door.z, { speed: 1.4 });
    await walkTo(pip, door.x + 0.6, door.z, { speed: 1.4 });
    removeEcho(pip);
    removeEcho(nell);
  },
  async after(): Promise<void> {
    await say(BR(), `Two very small trolls. They rolled them toward that old barn.`);
    if (q("pumpkins") < 1) {
      if (q("pumpkins") < 0) qSet("pumpkins", 0, { quiet: true });
      qSet("pumpkins", 1);
    }
  },
};
function stoneKindled(f: StoryFire): void {
  if (G.flags.stonesSolved) return;
  const k = f.puzzle;
  if (k === STONE_ORDER[STATE.stoneStep]) {
    STATE.stoneStep++;
    AUDIO.chime?.(STATE.stoneStep);
    if (STATE.stoneStep === 7) sceneStones();
    return;
  }
  STATE.stoneStep = 0;
  STATE.stoneFails++;
  setTimeout(() => {
    for (const s of SITES.circle.stones)
      if (s.fire.lit) {
        setFireLit(s.fire, false, true);
        for (let i = 0; i < 10; i++)
          PS.n.spawn(
            s.fire.x,
            s.fire.y + 0.2,
            s.fire.z,
            rnd(-0.5, 0.5),
            rnd(0.5, 1.2),
            rnd(-0.5, 0.5),
            0.9,
            0.2,
            0.5,
            _pc.set(0x8aa8c8),
            0.5,
            0,
            {},
          );
      }
    AUDIO.fizzle?.();
    UI.toast(
      "The stones go dark",
      "The ghost-fires gutter out together. Not that order.",
      "cold",
      3,
    );
    if (STATE.stoneFails === 2)
      UI.bubble(
        EL(),
        G.flags.readAltar
          ? "East first, where the sun rises. Then round the way the sun goes."
          : "The altar. There is something carved on the altar.",
        5,
      );
  }, 350);
}
async function sceneStones(): Promise<void> {
  G.flags.stonesSolved = true;
  await cutscene("stones", async () => {
    const C: StoryXYZ = SITES.circle,
      D: StoryXYZ = SITES.barrowDoor;
    camFocus(C.x, C.y + 1.5, C.z, 21);
    AUDIO.chime?.(6);
    ring(C.x, C.y + 0.1, C.z, 1, 12, 1.6, 0x9ad8ff);
    await wait(1.3);
    await say(
      "nar",
      `All seven fires burn blue and steady. Somewhere to the north-west, stone grinds on stone.`,
    );
    camFocus(D.x + 2, D.y + 1.2, D.z, 16);
    await wait(0.8);
    openSlab();
    await wait(2.6);
    await say(EL(), `The founders' door is open.`);
    await say(BR(), `I want it noted that I am not happy about this.`);
  });
  qSet("main", 8);
}
async function sceneAda(): Promise<void> {
  const T: StoryXYZ = UGP.adaTomb,
    ada = N("ada")!;
  await cutscene("ada", async () => {
    camFocus(T.x, T.y + 1.2, T.z, 10);
    UI.vision(true);
    AUDIO.vision?.();
    AUDIO.forcedMood = "hush";
    ada.away = false;
    for (let i = 0; i < 40; i++)
      PS.a.spawn(
        ada.x + rnd(-0.4, 0.4),
        ada.y + rnd(0, 1.8),
        ada.z + rnd(-0.4, 0.4),
        0,
        rnd(0.2, 0.6),
        0,
        rnd(1, 2),
        0.12,
        0.02,
        _pc.set(0xbfe0ff),
        1.2,
        0,
        { shape: 2, kind: 1, ly: 1 },
      );
    await wait(1.4);
    face(ada, player);
    await say(ada, `Three hundred years I have waited for a warm hand on my candles.`);
    await say(ada, `You carry my lantern.`);
    const i: number = await choose(["Your lantern?", "Who are you?"]);
    if (i === 0)
      await say(
        ada,
        `I carried it over the mountain. Orrin found it in my barrow, years ago, and wondered why it never lit. It only lights for a wick.`,
      );
    await say(
      ada,
      `I am Ada Emberwick. I brought my people over the mountain in the worst winter the world remembers. We were dying in the snow.`,
    );
    await say(
      ada,
      `And in the Wood there was a tree, and in the tree there was a fire that had never once gone out.`,
    );
    await say(
      ada,
      `I took it. I cut it out of the heart of the tree with a bronze knife, and I carried it home in that lantern, and my people lived.`,
    );
    await say(BR(), `Sounds like a good night's work.`);
    await say(
      ada,
      `The Wood died of it. Not at once — trees are slow, and so is grief. Its warmth ran out of the roots of the vale, and its cold grew teeth. You have met them. The gloam are the Wood, longing for its heart.`,
    );
    await say(
      ada,
      `And once a year, on the night the year turns, the Wood calls its fire home. Every flame that came from the heart goes out to answer it.`,
    );
    await say(
      ada,
      `Unless someone holds the heart fast through midnight, and gives the fire a reason to stay.`,
    );
    await choose(["The Kindling."]);
    await say(
      ada,
      `The Kindling. The heart is held, the fire stays, and the holder pays. It draws its warmth from whoever holds it.`,
    );
    await say(ada, `I held it first. I did not see the morning.`);
    await say(EL(), `…And every Elder since.`);
    await say(
      ada,
      `Every one. Some lasted ten winters, some three. Your Thom has carried it eleven. Touch his hands, if you doubt me.`,
    );
    await say(
      ada,
      `Orrin came to me a month ago and asked what I would do, if I could do it again. I told him the truth. “The fire was never ours.”`,
    );
    const j: number = await choose(["What should we do?", "Why did you never tell them?"]);
    if (j === 1) await say(ada, `I was dead, child. The dead are not much asked.`);
    await say(
      ada,
      `Give it back, if you can. Or carry it, if you must. But do not let another Kindler freeze for my theft.`,
    );
    UI.vision(false);
    AUDIO.forcedMood = null;
  });
  G.flags.adaMet = true;
  qSet("main", 9);
}
async function sceneConfession(): Promise<void> {
  const el = EL(),
    br = BR();
  await cutscene("confession", async () => {
    face(el, player);
    face(br, el);
    face(player, el);
    camFocus((el.x + player.x) / 2, el.y + 1.1, (el.z + player.z) / 2, 12);
    el.act = null;
    await say(el, `My people were the Wood's keepers. The green in it. The songs in the branches.`);
    await say(
      el,
      `When the heart was taken we did not die. We did something slower. Most of us became what you call gloam: cold, and hungry, and not remembering why.`,
    );
    await say(
      el,
      `I am one of the last who remembers being green. I have been cold for three hundred years.`,
    );
    await say(br, `…You're three hundred years old?`);
    await say(el, `Three hundred and forty.`);
    await say(br, `You don't look a day over two hundred.`);
    await say(
      el,
      `Orrin wrote to the scholars at Coldwater asking about the Kindling, and I answered him instead. For a year we wrote. He wanted the Kindlings to end. I wanted my Wood back.`,
    );
    await say(
      el,
      `But neither of us could carry the heart home. It burns the gloam-kin, and the Wood will not let a thief's village carry it. It needed a wick.`,
    );
    await say(
      el,
      `Someone the fire loves, who belongs to neither the Wood nor the village. I went looking. I found you in Coldwater, in the snow, warming your hands at a brazier that had gone out an hour before.`,
    );
    await say(
      el,
      `And I hired Brakka, because I thought you would want a friend, and I could not be one honestly.`,
    );
    await say(br, `I was hired to be a FRIEND?`);
    await say(el, `You were hired to carry the bags. The friend part you did by yourself.`);
    await say(
      el,
      `I lied to you both. I am sorry. I would do it again; the Wood is dying. But I am sorry.`,
    );
    const i: number = await choose([
      "You should have asked.",
      "We came this far together. We’ll finish it.",
      "I don’t know if I can trust you.",
    ]);
    if (i === 0) {
      G.flags.trust = 1;
      await say(el, `Yes. I should have. So: I am asking now. Help me finish what Orrin started.`);
    } else if (i === 1) {
      G.flags.trust = 2;
      await say(el, `…Thank you.`);
    } else {
      G.flags.trust = 0;
      await say(el, `Then don't. Trust the fire. It has never lied to you.`);
    }
    await say(br, `Well. I'm still getting paid, I hope.`);
    await say(el, `Double.`);
    await say(br, `Then I forgive everyone.`);
    el.act = "staff";
    await say(
      el,
      `Orrin went into the Gloamwood to give the heart back, and he hasn't come out. The old path in is warded with wisp-lamps, the Wood's own lights. They only take wisp-fire.`,
    );
    await say(
      el,
      `Mother Hesk, out on the Wisp Fen south of the Downs, catches wisps. She is… particular. But she will teach you.`,
    );
  });
  qSet("main", 10);
}
async function sceneHesk(): Promise<void> {
  const h = N("hesk")!;
  await cutscene("hesk", async () => {
    face(h, player);
    await say(h, `Don't touch the jars. If you're here about the wizard, he owes me a tank lid.`);
    face(h, EL());
    await say(h, `Hm. You're one of the green ones. Thought you'd all gone cold.`);
    await say(EL(), `Nearly.`);
    face(h, player);
    await say(h, `And you've got Ada's lantern. Well, well. You want a wisp.`);
    await say(
      h,
      `They're not spirits, whatever the songs say. They're the Wood's last warmth, leaking up through the fen like breath on a cold morning.`,
    );
    await say(
      h,
      `They don't like being chased. They like being let. Stand still with your lantern out and they'll come to warm themselves. Then draw, gently.`,
    );
    G.flags.wispTaught = true;
    await say(
      h,
      `Off you go. And if you see a large, offended toad on the western hummocks, his name is Bartholomew, and he owes me an apology.`,
    );
  });
  if (q("toad") < 0) qSet("toad", 0);
  qSet("main", 11);
}
async function sceneWispLearned(): Promise<void> {
  await cutscene(
    "wisp",
    async () => {
      await say(
        EL(),
        `There. Now you can send a light ahead of you: to a lamp, to a stone, or to lead the gloam astray.`,
      );
      await say(
        EL(),
        `The Gloamwood path begins north of the mill, past the wayfire at the wood's edge.`,
      );
    },
    { noBars: true },
  );
  qSet("main", 12);
  UI.toast(
    "Wisp (4)",
    "Press 4 to send a wisp where you’re pointing, or right-click a spot. It lights lamps, raises wisp-stones and lures gloam away.",
    "info",
    7,
  );
}
