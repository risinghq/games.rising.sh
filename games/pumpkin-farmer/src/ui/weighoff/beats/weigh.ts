// A pumpkin on the scale: yours gets the long reveal, everybody else's the short one.
import { entryOf } from "../../../sim/weighoff.js";
import type { BeatBuilder } from "../ctx.js";
import { rivalWeigh } from "./rival.js";
import { yourReveal } from "./reveal.js";

export const weigh: BeatBuilder = (s, st) => {
  if (st.k !== "weigh") return null;
  return entryOf(s, st.id)?.you ? yourReveal(s, st) : rivalWeigh(s, st);
};
