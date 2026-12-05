// ---- village leaders: Hilda, the smith ------------------------------------------------------------
import { G, q } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { BR } from "../types-and-helpers.js";
import { oneOf } from "../conversation-primitives.js";
import { MAIN_STAGE_FORGE_FIRE } from "./stages.js";
import { sceneAxe } from "../../scenes/act_one/report.js";
import { ENDLINES } from "../../finale/epilogue.js";

function hildaIdleLines(m: number): string[] {
  if (m < MAIN_STAGE_FORGE_FIRE)
    return [
      `Mind the sparks. They don't mind you.`,
      `Nine years that forge has burned. I'm not letting it go out for a festival, and I'm not letting it go out for a wizard.`,
    ];
  return [
    `How's the axe, dwarf?`,
    `If the fires go out at midnight, mine goes with them. Nine years. Gone in a breath. Find that stone.`,
    `Sparks are for friends. Don't waste them.`,
  ];
}

export function talkHilda(c: StoryCharacter): StoryConversation | null {
  const m = q("main");
  if (m === MAIN_STAGE_FORGE_FIRE && G.spells.flare) return () => sceneAxe();
  if (G.ending) return async () => oneOf(c, ENDLINES.hilda());
  return async () => {
    if (m === MAIN_STAGE_FORGE_FIRE)
      return void (await say(
        c,
        `Rook sent you. Course he did. Draw from the forge first — go on, it doesn't bite. Much.`,
      ));
    await oneOf(c, hildaIdleLines(m));
    if (c._li === 0 && m > MAIN_STAGE_FORGE_FIRE) await say(BR(), `Singing.`);
  };
}
