// ---- village leaders: Marta and Sir Basil, at the inn ---------------------------------------------
// Marta asks you to light the grate in Sir Basil's room, then rewards you with a spark.
import { G, giveSpark, q, qSet } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_HARVEST_EVE,
  MAIN_STAGE_WARM_LANTERN,
  SIDE_ASKED,
  SIDE_LIT,
  SIDE_REWARDED,
} from "./stages.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function martaAsksForBasilsGrate(c: StoryCharacter): Promise<void> {
  await say(
    c,
    `Oh, love, you've a lantern — a working one? Then you can help me. Sir Basil's been asleep upstairs since noon and the grate in his room's gone cold.`,
  );
  await say(
    c,
    `If the fires die at midnight I don't want him dying with them, the daft old knight. Light it for me? Room at the west end.`,
  );
  qSet("basil", SIDE_ASKED);
}

async function martaThanksYou(c: StoryCharacter): Promise<void> {
  await say(c, `He's up? Talking about dragons? That's him, then. Bless you.`);
  await say(
    c,
    `Here. My hearth's been lit from the Hearthstone every year since I was a girl. Take a spark of it. Old custom.`,
  );
  giveSpark("marta", "Marta");
  qSet("basil", SIDE_REWARDED);
}

function martaIdleLines(m: number): string[] {
  if (m === MAIN_STAGE_HARVEST_EVE)
    return [
      `Welcome to the Gilded Goose, loves! Hot cider's on the hob, and the stew's only slightly haunted.`,
      `Elder Thom will light the lanterns at dusk. You don't want to miss it.`,
    ];
  return [
    `Hot cider, on the house tonight. Nobody's paying for anything on a night like this.`,
    `Dunstan's in the cellar counting barrels. He counts when he's scared.`,
    `If you're going out after dark, take a scarf. Take two.`,
  ];
}

export function talkMarta(c: StoryCharacter): StoryConversation | null {
  return async () => {
    const basil = q("basil"),
      m = q("main");
    if (G.ending) return void (await oneOf(c, ENDLINES.marta()));
    if (basil < 0 && m >= MAIN_STAGE_WARM_LANTERN)
      return martaAsksForBasilsGrate(c);
    if (basil === SIDE_LIT) return martaThanksYou(c);
    await oneOf(c, martaIdleLines(m));
  };
}

export function talkBasil(c: StoryCharacter): StoryConversation | null {
  return async () => {
    const basil = q("basil");
    if (basil === SIDE_LIT || basil === SIDE_REWARDED) {
      await oneOf(c, [
        `A dragon! I was dreaming of a dragon. It was very polite.`,
        `Harvest Eve already? Splendid. Is there cider? There's always cider.`,
        `I am a knight. Retired. Mostly from being awake.`,
      ]);
      return;
    }
    await say(
      "nar",
      "Sir Basil is asleep. He is snoring in a way that suggests he has done it professionally for years.",
    );
  };
}
