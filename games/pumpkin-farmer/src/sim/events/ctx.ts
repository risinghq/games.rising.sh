// Shared constants and month and phase checks for the director.
import { T } from "../tuning.js";
import { monthOf, isWeekend } from "../calendar.js";
import type { State } from "../types.js";

export const E = T.events,
  CAT = E.cat;
export const growing = (s: State) => s.clock.phase === "grow";
export const weekendNow = (s: State) =>
  s.clock.phase === "october" && isWeekend(s.clock.day);
export const inMonths = (s: State, months: string | string[]) =>
  months.includes(monthOf(s.clock.day));
