// What the forecast bar may know about a day's weather: Hal's forecast aside, only climatology and the year's mood hint.
import { T } from "../tuning.js";
import { monthOf, LAST_DAY } from "../calendar.js";
import { clamp } from "../util.js";
import type { State } from "../types.js";

// The year's mood is what Old Moss hinted in the Almanac (from year 3, right 70% of the time), never the truth.
export const mood = (s: State) => {
  const a =
    s.clock.year >= T.weather.archetypeFromYear
      ? T.weather.archetypes[s.weather.hint]
      : undefined;
  return { b: a?.b ?? 0, heatMul: a?.heatMul ?? 1 };
};
export const climF = (s: State, t: number) =>
  clamp(T.weather.mu[monthOf(Math.min(t, LAST_DAY))] + mood(s).b, 0, 1);
