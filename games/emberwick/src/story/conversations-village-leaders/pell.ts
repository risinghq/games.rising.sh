// ---- village leaders: Pell, the apprentice --------------------------------------------------------
import { G, q } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { MAIN_STAGE_BEFORE_MIDNIGHT } from "../quests/main.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_EMPTY_CRADLE,
  MAIN_STAGE_FILL_LANTERN,
  MAIN_STAGE_KINDLING_STONES,
  MAIN_STAGE_WARM_LANTERN,
  MAIN_STAGE_WHAT_ORRIN_DID,
} from "./stages.js";
import { sceneLantern } from "../../scenes/act-one/arrival.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function pellTellsOfTheWestRoad(c: StoryCharacter): Promise<void> {
  G.flags.pellWest = true;
  await say(
    c,
    `He took it himself? …He must have had a reason. He always has a reason. Usually it's a terrible reason, but it's a reason.`,
  );
  await say(
    c,
    `He's been walking out the west road every evening this week. Toward the Downs. Said he was “reading old stones”. He came back frozen every night.`,
  );
}

function pellIdleLines(m: number): string[] {
  if (m < MAIN_STAGE_BEFORE_MIDNIGHT)
    return [
      `Master Orrin has a hat for everything. Thinking, walking, telling the Elder he's wrong. He took three with him. Three is a bad sign.`,
      `The top floor's his study. If he left a clue, it's up there, under a hat.`,
      `I've kept the cauldron going. It's the only thing in this tower I know how to do.`,
    ];
  return [
    `You found him! Is he— is he wearing a hat? He's not wearing a hat. Oh no.`,
    `I'll be on the Long Field with everyone. I'm bringing the cauldron. Don't ask.`,
  ];
}

export function talkPell(c: StoryCharacter): StoryConversation | null {
  const m = q("main");
  if (m === MAIN_STAGE_WARM_LANTERN) return () => sceneLantern();
  if (G.ending) return async () => oneOf(c, ENDLINES.pell());
  return async () => {
    if (m === MAIN_STAGE_FILL_LANTERN)
      return void (await say(
        c,
        `Hold it to the fire under the cauldron and… want it. That's all Master ever told me. You have to want it.`,
      ));
    if (m === MAIN_STAGE_EMPTY_CRADLE)
      return void (await say(
        c,
        `The undercroft stairs are behind me. Mind Fizzwick, he bites. Verbally.`,
      ));
    if (
      m >= MAIN_STAGE_WHAT_ORRIN_DID &&
      m < MAIN_STAGE_KINDLING_STONES &&
      !G.flags.pellWest
    )
      return pellTellsOfTheWestRoad(c);
    await oneOf(c, pellIdleLines(m));
  };
}
