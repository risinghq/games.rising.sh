// The line pools ({template} variables) every voice draws on (design §11).
// Voice rules (§11): lines <= 110 characters, at most 3 per card, never explain a number the UI shows.
import { CAST } from "./cast.js";
import { GIANTS } from "./giants.js";
import { NEWS } from "./news.js";
import { GUIDANCE } from "./guidance.js";
import { SEASON } from "./season.js";
import { WO } from "./wo.js";
import { WINTER } from "./winter.js";

export const LINES = {
  ...CAST,
  ...GIANTS,
  ...NEWS,
  ...GUIDANCE,
  season: SEASON,
  wo: WO,
  winter: WINTER,
};
