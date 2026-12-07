import { R } from "../core/shared.js";
import { G, giveSpark, q, qSet } from "../state.js";
import { say } from "../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversationFactory,
} from "./types-and-helpers.js";
import { EL, fireLit } from "./types-and-helpers.js";
import { giveHat } from "../setup/collectibles.js";
import { oneOf } from "./conversation-primitives.js";
import { elowenHint } from "./character-conversation-logic.js";
import { carryShow, placeToadHome } from "../setup/carryables.js";
import { sceneHesk } from "../scenes/act-two/index.js";
import { sceneTrollWake } from "../scenes/act-three.js";
import { ENDLINES } from "../finale/epilogue.js";

export const TALK_OUTSKIRTS: Record<string, StoryConversationFactory> = {
  // -- under the village --
  nettle: (c: StoryCharacter) => async () => {
    const t = q("tunnel");
    if (t < 0) {
      await say(c, `You didn't see me, I didn't see you. Lovely arrangement.`);
      await say(
        c,
        `East tunnel runs to the inn cellar. West goes under the wizard's tower. North… north is where the snoring comes from. We stopped going north when the roof came down.`,
      );
      await say(
        c,
        `Left my sack on the far side, too. If you've got anything in that lantern that goes bang, I'd be grateful. Grateful-ish.`,
      );
      qSet("tunnel", 0);
      return;
    }
    if (t === 2) {
      await say(
        c,
        `My sack! Don't look in it. Here — for your trouble. Found it in the tunnels years back. Pointy. Not my style.`,
      );
      G.items.sack = false;
      G.carry = null;
      carryShow(null);
      qSet("tunnel", 3);
      giveHat("disguise");
      await say(
        c,
        `It's got a beard sewn in it. Smugglers' wizard, I reckon. Or a wizard's smuggler.`,
      );
      return;
    }
    await oneOf(c, [
      `The north tunnel comes out in the troll's cave. We used to bring brandy down off the mountain that way. Then something big moved in and ate the delivery. And the mule.`,
      `Raise you a copper.`,
    ]);
  },
  fizz: (c: StoryCharacter) => async () => {
    const m = q("main");
    if (m >= 3 && m < 5 && !G.flags.fizzSaw) {
      G.flags.fizzSaw = true;
      await say(
        c,
        `I said NOTHING. For the record. I was asleep. Upside down. With my eyes open.`,
      );
      await say(
        c,
        `…He said “not a word, Fizz.” So I'm not saying a word. I'm saying several hundred. He went down the west tunnel, toward the den. Then out. With three hats on. Three!`,
      );
      return;
    }
    await oneOf(c, [
      `Psst! You! Open the cage and I'll grant you three wishes!`,
      `Fine. Two wishes. One and a half. A strongly worded suggestion?`,
      `Orrin calls me “a lesson in reading the small print”. The small print was VERY small.`,
    ]);
  },
  troll: (c: StoryCharacter) => {
    if (!G.flags.trollAwake && fireLit("troll_fire"))
      return () => sceneTrollWake();
    if (G.flags.trollAwake)
      return async () =>
        oneOf(
          c,
          G.ending
            ? ENDLINES.troll()
            : [
                `Troll come down at midnight. Troll not like gloam.`,
                `Duchess is sheep. Duchess is friend. Do not eat Duchess.`,
                `Small Ada asked troll to keep the cold up top. Troll keep it. Three hundred years. Nobody say thank you. Troll not mind. Much.`,
              ],
        );
    return async () => {
      await say(c, `ZZZZzzzzz… *SNNNNRRRRK*… zzz…`);
      if (q("troll") < 0) qSet("troll", 0);
      if (!fireLit("troll_fire")) {
        await say(
          EL(),
          `His fire has gone out. Trolls sleep deepest in the cold. Kindle it, and he might wake kindly.`,
        );
        if (q("troll") === 0) qSet("troll", 1);
      }
    };
  },
  // -- the fen --
  hesk: (c: StoryCharacter) => {
    const m = q("main"),
      td = q("toad");
    if (m === 10) return () => sceneHesk();
    return async () => {
      if (G.ending) return void (await oneOf(c, ENDLINES.hesk()));
      if (td === 1) {
        await say(c, `Bartholomew. You absolute pudding.`);
        await say(
          "nar",
          "Bartholomew is lowered into his tank. He turns his back on everyone, with enormous dignity.",
        );
        await say(
          c,
          `He'll sulk till spring. Thank you. A spark of my cauldron for your trouble. It's green, but it's warm.`,
        );
        G.carry = null;
        carryShow(null);
        G.items.toad = false;
        giveSpark("hesk", "Mother Hesk");
        qSet("toad", 2);
        placeToadHome();
        return;
      }
      if (m < 10) {
        await say(
          c,
          `Don't touch the jars. If you're here about the wizard, he owes me a tank lid.`,
        );
        if (td < 0) {
          await say(
            c,
            `And if you see a large, offended toad on the western hummocks, his name is Bartholomew, and he owes me an apology.`,
          );
          qSet("toad", 0);
        }
        return;
      }
      if (td < 0) {
        await say(
          c,
          `If you see a large, offended toad on the western hummocks, his name is Bartholomew, and he owes me an apology.`,
        );
        qSet("toad", 0);
        return;
      }
      await oneOf(c, [
        `Wisps come to warm things that hold still. Most people can't hold still. Most people are idiots.`,
        `The Gloamwood path starts north of the mill. Light the lamps as you go. The gloam hate a lit lamp.`,
        `Don't touch the jars.`,
      ]);
    };
  },
  brakka: (c: StoryCharacter) => async () => {
    const errands: string[] = [];
    if (q("oven") === 0)
      errands.push(
        `Mira's oven's still cold. A bakery with a cold oven is a crime, I'm fairly sure.`,
      );
    if (q("oven") === 1)
      errands.push(
        `Mira doesn't know her oven's lit yet. Somebody should tell her. Somebody with a lantern.`,
      );
    if (q("shrine") === 1)
      errands.push(`The shrine's burning. Sister Agnes will want to hear it.`);
    if (q("basil") === 0)
      errands.push(
        `Marta wanted that sleeping knight's grate lit. Upstairs at the Goose.`,
      );
    if (q("shrine") === 0)
      errands.push(
        `Sister Agnes asked us to light the shrine at the crossroads. South road.`,
      );
    if (q("cat") >= 0 && q("cat") < 2)
      errands.push(
        `Somebody's cat is sitting on an island in the fen, being smug about it.`,
      );
    if (q("pumpkins") === 0)
      errands.push(
        `Wil's farm's down the south road. Cold hearth, he said. Cold hearths remember things, apparently.`,
      );
    if (q("watch") === 2)
      errands.push(
        `Four beacons, four hills. Rook'll owe us. I like being owed.`,
      );
    if (q("troll") >= 0 && !G.flags.trollAwake && q("main") >= 1)
      errands.push(
        `If everyone blames the troll, maybe someone should ask the troll. Politely. From a distance.`,
      );
    if (G.carry)
      errands.push(
        G.carry === "toad"
          ? `The toad is staring at me.`
          : G.carry === "cat"
            ? `That cat has opinions about how you're holding it.`
            : `What's in the sack? …Don't tell me.`,
      );
    const base: string[] = [
      `Lead on. I'll be right behind you. Well — slightly behind, and a bit below.`,
      `If anything in this valley needs hitting, I'm your dwarf.`,
      `I'm not cold. Dwarves don't get cold. We get grumpy, which is warmer.`,
    ];
    await oneOf(c, errands.length && R() < 0.7 ? errands : base);
  },
  elowen: (c: StoryCharacter) => async () => {
    await say(c, elowenHint());
  },
  ada: (c: StoryCharacter) => async () =>
    oneOf(c, [
      `Give it back, if you can. Or carry it, if you must.`,
      `I was so cold, child. You cannot know how cold. That is not an excuse. It is only the truth.`,
      `My lantern suits you.`,
    ]),
  orrin: (c: StoryCharacter) => async () => {
    if (G.ending) return void (await oneOf(c, ENDLINES.orrin()));
    await oneOf(c, [
      `Go on, go on. I'll catch up. I'm old, not slow. Well. I'm both.`,
      `Thom will be on the Long Field with his whole village. Stubborn as a gatepost and twice as wooden.`,
      `You've found ${G.hats.length} of my hats. ${G.hats.length >= 8 ? "Remarkable. Keep them. I am done worrying." : "There are more. I lose hats the way other people lose arguments."}`,
    ]);
  },
};
