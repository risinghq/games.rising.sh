// Speed rules (design §2).
import { T } from "../tuning.js";
import { isWeekend } from "../calendar.js";
import type { State } from "../types.js";

// ------------------------------------------------------------ speed rules (design §2)
export function speedRules(s: State): {
  speeds: readonly number[];
  skip: boolean;
} {
  const c = s.clock;
  if (c.phase === "grow") return { speeds: T.clock.speeds.grow, skip: true };
  if (c.phase === "october")
    return isWeekend(c.day)
      ? { speeds: T.clock.speeds.weekend, skip: false }
      : { speeds: T.clock.speeds.weekday, skip: true };
  return { speeds: [], skip: false };
}
export function syncSub(s: State) {
  const c = s.clock;
  c.sub =
    c.phase !== "october"
      ? null
      : s.story.cards.length
        ? "card"
        : isWeekend(c.day)
          ? "weekend"
          : "weekday";
  const r = speedRules(s);
  if (!r.speeds.length) return;
  if (c.speed === T.clock.skip) {
    if (!r.skip) c.speed = 1;
  } else if (!r.speeds.includes(c.speed))
    c.speed = Math.max(...r.speeds.filter((v) => v <= c.speed));
}
