// ---- village leaders: who says what ---------------------------------------------------------------
import type { StoryConversationFactory } from "../types-and-helpers.js";
import { talkThom } from "./thom.js";
import { talkPell } from "./pell.js";
import { talkRook } from "./rook.js";
import { talkHilda } from "./hilda.js";
import { talkBasil, talkMarta } from "./inn.js";
import { talkMira } from "./mira.js";
import { talkAgnes } from "./agnes.js";

export const TALK_LEADERS: Record<string, StoryConversationFactory> = {
  thom: talkThom,
  pell: talkPell,
  rook: talkRook,
  hilda: talkHilda,
  marta: talkMarta,
  basil: talkBasil,
  mira: talkMira,
  agnes: talkAgnes,
};
