// ---- village leaders: Elder Thom ------------------------------------------------------------------
import { G, q } from "../../state.js";
import { choose, say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { BR } from "../types-and-helpers.js";
import { MAIN_STAGE_BEFORE_MIDNIGHT } from "../quests/main.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_ELOWEN,
  MAIN_STAGE_GLOAMWOOD,
  MAIN_STAGE_HARVEST_EVE,
  MAIN_STAGE_LONG_FIELD,
  MAIN_STAGE_WHAT_ORRIN_DID,
} from "./stages.js";
import { sceneAlarm } from "../../scenes/act_one/arrival.js";
import { sceneReport } from "../../scenes/act_one/report.js";
import { askField } from "../../finale/midnight-field/ask_field.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function thomFearsForTheStone(
  c: StoryCharacter,
  m: number,
): Promise<void> {
  await say(
    c,
    m >= MAIN_STAGE_GLOAMWOOD
      ? `The Long Field at midnight. I'll be there, stone or no stone.`
      : `Any word of Orrin? Of the stone?`,
  );
  const answer: number = await choose([
    "Ada told us what the Kindling costs.",
    "Not yet.",
  ]);
  if (answer !== 0) {
    await say(c, `Then hurry. Please.`);
    return;
  }
  G.flags.thomPrice = true;
  await say(c, `Did she.`);
  await say(
    c,
    `...Then you know why it has to be me. I'm seventy-one. I've buried a wife and a brother. Better me than someone with a life still in front of them.`,
  );
  await say(
    BR(),
    `That's not how it works. You don't get to be cold so they can be warm.`,
  );
  await say(
    c,
    `That is exactly how it works, Master Dwarf. That's what an Elder is for.`,
  );
  c.act = "warm";
}

function thomIdleLines(m: number): string[] {
  if (m < MAIN_STAGE_WHAT_ORRIN_DID)
    return [
      `Go with Pell. If Orrin left you something, he meant you to have it.`,
      `Eleven Harvests I've carried that stone. I don't know what to do with my hands without it.`,
      `Rook will tear the mountain apart looking for that troll. Let him. It keeps him warm.`,
    ];
  if (m < MAIN_STAGE_GLOAMWOOD)
    return [
      `Find Orrin. Find the stone. And come back, the three of you. The gloam are worse every year.`,
      `My hands? Old man's hands. Always cold. Don't fuss.`,
      `Keep to the paths after dark. The wayfires will see you home.`,
    ];
  return [
    `The Long Field at midnight. I'll be there, stone or no stone.`,
    `If you find him, tell that old fool I'm not angry. Tell him I'm furious, but I'm not angry.`,
  ];
}

export function talkThom(c: StoryCharacter): StoryConversation | null {
  const m = q("main");
  if (m === MAIN_STAGE_HARVEST_EVE) return () => sceneAlarm();
  if (m === MAIN_STAGE_WHAT_ORRIN_DID) return () => sceneReport();
  if (G.ending) return async () => oneOf(c, ENDLINES.thom());
  if (m === MAIN_STAGE_BEFORE_MIDNIGHT) return () => askField();
  if (m >= MAIN_STAGE_LONG_FIELD) return null;
  return async () => {
    if (m >= MAIN_STAGE_ELOWEN && !G.flags.thomPrice)
      return thomFearsForTheStone(c, m);
    await oneOf(c, thomIdleLines(m));
  };
}
