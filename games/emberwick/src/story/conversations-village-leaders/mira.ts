// ---- village leaders: Mira, the baker -------------------------------------------------------------
import { G, giveSpark, q, qSet } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { fireLit } from "../types-and-helpers.js";
import { MAIN_STAGE_BEFORE_MIDNIGHT } from "../quests/main.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_WARM_LANTERN,
  SIDE_ASKED,
  SIDE_LIT,
  SIDE_REWARDED,
} from "./stages.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function miraAsksForTheOven(c: StoryCharacter): Promise<void> {
  await say(
    c,
    `My oven! I ran out when the bell rang and it went out. It's not been out in twenty years. Twenty! I could weep into the dough.`,
  );
  if (G.flags.lantern)
    await say(
      c,
      `Is that a wick-lantern? Like Orrin's? Oh, please — kindle it for me. Just a breath of flame, it'll do the rest.`,
    );
  else
    await say(
      c,
      `If only somebody could carry a flame in here without it blowing out…`,
    );
  qSet("oven", SIDE_ASKED);
}

async function miraThanksYou(c: StoryCharacter): Promise<void> {
  await say(
    c,
    q("main") >= MAIN_STAGE_BEFORE_MIDNIGHT
      ? `You lit it? Even with all this? Thank you, thank you. Take a spark — it's custom, and anyway you've earned a whole loaf.`
      : `Listen to it. Purring. Thank you, thank you. Take a spark — it's custom, and anyway you've earned a whole loaf.`,
  );
  giveSpark("mira", "Mira");
  qSet("oven", SIDE_REWARDED);
}

export function talkMira(c: StoryCharacter): StoryConversation | null {
  return async () => {
    const oven = q("oven");
    if (G.ending) return void (await oneOf(c, ENDLINES.mira()));
    if (q("main") >= MAIN_STAGE_WARM_LANTERN && oven < 0 && !fireLit("oven"))
      return miraAsksForTheOven(c);
    if (oven === SIDE_LIT) return miraThanksYou(c);
    await oneOf(c, [
      `Pumpkin loaf, fresh! Careful, it's hotter than gossip.`,
      `I've been baking since before dawn. The oven never sleeps, so neither do I.`,
      `If the fires go out at midnight, I'm going to hug this oven until it lights again.`,
    ]);
  };
}
