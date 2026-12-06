// ---- village leaders: Sister Agnes, at the chapel -------------------------------------------------
import { G, giveSpark, q, qSet } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_ELOWEN,
  MAIN_STAGE_WARM_LANTERN,
  SIDE_ASKED,
  SIDE_LIT,
  SIDE_REWARDED,
} from "./stages.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function agnesAsksYouToCarryTheFlame(c: StoryCharacter): Promise<void> {
  await say(
    c,
    `Every Harvest Eve I carry a flame from this altar to the travellers' shrine at the crossroads, so anyone walking home tonight has a light.`,
  );
  await say(
    c,
    `I can't leave the chapel tonight — too many frightened people with candles. Would you carry it for me? South road, past the Long Field.`,
  );
  qSet("shrine", SIDE_ASKED);
}

async function agnesThanksYou(c: StoryCharacter): Promise<void> {
  await say(
    c,
    `You lit it. Then somebody, somewhere tonight, will find their way home. That's a better prayer than any I know.`,
  );
  giveSpark("agnes", "Sister Agnes");
  qSet("shrine", SIDE_REWARDED);
}

async function agnesOnAda(c: StoryCharacter): Promise<void> {
  G.flags.agnesAda = true;
  await say(
    c,
    `You've been to the founders. I can see it on you — the dead leave a chill.`,
  );
  await say(
    c,
    `We pray for Ada Emberwick every Harvest. “She brought the fire over the mountain.” I wonder now if we were praying for the right thing.`,
  );
}

export function talkAgnes(c: StoryCharacter): StoryConversation | null {
  return async () => {
    const shrine = q("shrine"),
      m = q("main");
    if (G.ending) return void (await oneOf(c, ENDLINES.agnes()));
    if (m >= MAIN_STAGE_WARM_LANTERN && shrine < 0)
      return agnesAsksYouToCarryTheFlame(c);
    if (shrine === SIDE_LIT) return agnesThanksYou(c);
    if (m >= MAIN_STAGE_ELOWEN && !G.flags.agnesAda) return agnesOnAda(c);
    await oneOf(c, [
      `Light a candle for the harvest, traveller.`,
      `The candles on this altar were lit from the Hearthstone last Harvest. Old candle-flame sees clearly. That is what the Book says, anyway.`,
      `Fear is a cold thing. Stand by the candles a moment.`,
    ]);
  };
}
