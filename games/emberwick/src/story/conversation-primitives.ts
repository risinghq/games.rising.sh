import { say } from "../dialog/dialogue.js";
import type { StoryCharacter } from "./types-and-helpers.js";

// ---- conversations -------------------------------------------------------------------------------------------
// TALK[id](c) returns an async conversation (or null to fall back on chatter)
export async function oneOf(c: StoryCharacter, lines: string[]): Promise<void> {
  const i = ((c._li ?? -1) + 1) % lines.length;
  const line = lines[i];
  if (line === undefined) return;
  c._li = i;
  await say(c, line);
}
