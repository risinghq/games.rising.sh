// ---- Act Two story scenes -----------------------------------------------------------------------------------------------
import { rnd } from "../../core/shared.js";
import { UGP } from "../../under/state.js";
import { player } from "../../chars/population/placement.js";
import { PS, _pc } from "../../systems/particles.js";
import { UI } from "../../ui/compose.js";
import { G, q, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { choose, say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import { camFocus } from "../../dialog/camera.js";
import { AUDIO } from "../../audio/audio.js";
import type { StoryXYZ } from "../../story/types-and-helpers.js";
import { BR, EL, N } from "../../story/types-and-helpers.js";
import { face } from "../../world/shared-types-helpers.js";

const ADA_MOTE_COUNT = 40;
const ADA_MOTE_SPREAD = 0.4;
const ADA_MOTE_HEIGHT = 1.8;
const ADA_MOTE_COLOR = 0xbfe0ff;

// Pale motes rising off Ada as the vision opens.
function spawnAdaVisionMotes(ada: NonNullable<ReturnType<typeof N>>): void {
  for (let i = 0; i < ADA_MOTE_COUNT; i++)
    PS.a.spawn(
      ada.x + rnd(-ADA_MOTE_SPREAD, ADA_MOTE_SPREAD),
      ada.y + rnd(0, ADA_MOTE_HEIGHT),
      ada.z + rnd(-ADA_MOTE_SPREAD, ADA_MOTE_SPREAD),
      0,
      rnd(0.2, 0.6),
      0,
      rnd(1, 2),
      0.12,
      0.02,
      _pc.set(ADA_MOTE_COLOR),
      1.2,
      0,
      { shape: 2, kind: 1, ly: 1 },
    );
}

export async function sceneAda(): Promise<void> {
  const tomb: StoryXYZ = UGP.adaTomb,
    ada = N("ada")!;
  await cutscene("ada", async () => {
    camFocus(tomb.x, tomb.y + 1.2, tomb.z, 10);
    UI.vision(true);
    AUDIO.vision?.();
    AUDIO.forcedMood = "hush";
    ada.away = false;
    spawnAdaVisionMotes(ada);
    await wait(1.4);
    face(ada, player);
    await say(
      ada,
      `Three hundred years I have waited for a warm hand on my candles.`,
    );
    await say(ada, `You carry my lantern.`);
    const lanternChoice: number = await choose([
      "Your lantern?",
      "Who are you?",
    ]);
    if (lanternChoice === 0)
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
    const questionChoice: number = await choose([
      "What should we do?",
      "Why did you never tell them?",
    ]);
    if (questionChoice === 1)
      await say(ada, `I was dead, child. The dead are not much asked.`);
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
export async function sceneConfession(): Promise<void> {
  const elder = EL(),
    brakka = BR();
  await cutscene("confession", async () => {
    face(elder, player);
    face(brakka, elder);
    face(player, elder);
    camFocus(
      (elder.x + player.x) / 2,
      elder.y + 1.1,
      (elder.z + player.z) / 2,
      12,
    );
    elder.act = null;
    await say(
      elder,
      `My people were the Wood's keepers. The green in it. The songs in the branches.`,
    );
    await say(
      elder,
      `When the heart was taken we did not die. We did something slower. Most of us became what you call gloam: cold, and hungry, and not remembering why.`,
    );
    await say(
      elder,
      `I am one of the last who remembers being green. I have been cold for three hundred years.`,
    );
    await say(brakka, `…You're three hundred years old?`);
    await say(elder, `Three hundred and forty.`);
    await say(brakka, `You don't look a day over two hundred.`);
    await say(
      elder,
      `Orrin wrote to the scholars at Coldwater asking about the Kindling, and I answered him instead. For a year we wrote. He wanted the Kindlings to end. I wanted my Wood back.`,
    );
    await say(
      elder,
      `But neither of us could carry the heart home. It burns the gloam-kin, and the Wood will not let a thief's village carry it. It needed a wick.`,
    );
    await say(
      elder,
      `Someone the fire loves, who belongs to neither the Wood nor the village. I went looking. I found you in Coldwater, in the snow, warming your hands at a brazier that had gone out an hour before.`,
    );
    await say(
      elder,
      `And I hired Brakka, because I thought you would want a friend, and I could not be one honestly.`,
    );
    await say(brakka, `I was hired to be a FRIEND?`);
    await say(
      elder,
      `You were hired to carry the bags. The friend part you did by yourself.`,
    );
    await say(
      elder,
      `I lied to you both. I am sorry. I would do it again; the Wood is dying. But I am sorry.`,
    );
    const trustChoice: number = await choose([
      "You should have asked.",
      "We came this far together. We’ll finish it.",
      "I don’t know if I can trust you.",
    ]);
    if (trustChoice === 0) {
      G.flags.trust = 1;
      await say(
        elder,
        `Yes. I should have. So: I am asking now. Help me finish what Orrin started.`,
      );
    } else if (trustChoice === 1) {
      G.flags.trust = 2;
      await say(elder, `…Thank you.`);
    } else {
      G.flags.trust = 0;
      await say(elder, `Then don't. Trust the fire. It has never lied to you.`);
    }
    await say(brakka, `Well. I'm still getting paid, I hope.`);
    await say(elder, `Double.`);
    await say(brakka, `Then I forgive everyone.`);
    elder.act = "staff";
    await say(
      elder,
      `Orrin went into the Gloamwood to give the heart back, and he hasn't come out. The old path in is warded with wisp-lamps, the Wood's own lights. They only take wisp-fire.`,
    );
    await say(
      elder,
      `Mother Hesk, out on the Wisp Fen south of the Downs, catches wisps. She is… particular. But she will teach you.`,
    );
  });
  qSet("main", 10);
}
export async function sceneHesk(): Promise<void> {
  const hesk = N("hesk")!;
  await cutscene("hesk", async () => {
    face(hesk, player);
    await say(
      hesk,
      `Don't touch the jars. If you're here about the wizard, he owes me a tank lid.`,
    );
    face(hesk, EL());
    await say(
      hesk,
      `Hm. You're one of the green ones. Thought you'd all gone cold.`,
    );
    await say(EL(), `Nearly.`);
    face(hesk, player);
    await say(
      hesk,
      `And you've got Ada's lantern. Well, well. You want a wisp.`,
    );
    await say(
      hesk,
      `They're not spirits, whatever the songs say. They're the Wood's last warmth, leaking up through the fen like breath on a cold morning.`,
    );
    await say(
      hesk,
      `They don't like being chased. They like being let. Stand still with your lantern out and they'll come to warm themselves. Then draw, gently.`,
    );
    G.flags.wispTaught = true;
    await say(
      hesk,
      `Off you go. And if you see a large, offended toad on the western hummocks, his name is Bartholomew, and he owes me an apology.`,
    );
  });
  if (q("toad") < 0) qSet("toad", 0);
  qSet("main", 11);
}
export async function sceneWispLearned(): Promise<void> {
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
