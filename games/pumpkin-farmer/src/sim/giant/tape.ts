// The tape: Measure, Edna's Sunday tape.
import { dowName } from "../calendar.js";
import { round2 } from "../util.js";
import { fireNow } from "../events.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import { GT, type Fruiting } from "./ctx.js";
import { pace } from "./pace.js";
import { tape } from "./weight.js";

// ------------------------------------------------------------ [C] the tape (Measure, Edna's Sunday tape, the Vine Crawl)
// One tape: OTT over her, the chart estimate, a dot on the chart, the sign. `by` is who held it ('you', 'edna', 'crawl').
export function takeTape(s: State, ctx: Ctx, p: Fruiting, by = "you") {
  const d = s.clock.day,
    { ott, est } = tape(s, p),
    prev = p.measures.at(-1);
  p.measures.push({ day: d, ott, est, by });
  if (p.measures.length > 120) p.measures.shift();
  p.est = est;
  p.ottShown = ott;
  const days = prev ? d - prev.day : 0,
    delta = prev ? est - prev.est : 0,
    perDay = days ? delta / days : 0;
  let record = false;
  // a personal-best day: only a real jump counts (8% over the old best), and the toast keeps its cooldown
  if (prev && perDay >= 5 && perDay > p.bestPerDay * 1.08) {
    const first = !p.bestPerDay;
    p.bestPerDay = round2(perDay);
    s.giant.lastRecord = {
      lb: Math.round(perDay),
      days,
      name: p.name || "Her",
    };
    record = !first && fireNow(s, ctx, "record_day");
  } else if (prev && perDay > p.bestPerDay) p.bestPerDay = round2(perDay);
  const pc = pace(s, p);
  ctx.emit({ type: "giant/measure", plot: p.plot, by });
  ctx.emit({
    type: "giant/measured",
    plot: p.plot,
    ott,
    est,
    delta,
    days,
    perDay: Math.round(perDay),
    record,
    by,
    pace: pc,
  });
  return { ott, est, delta, days, pace: pc };
}
export const nextTapeDay = (p: GiantPlant | null) => {
  const last = p?.measures.at(-1);
  return last ? last.day + GT.measureEvery : 0;
};
export const tapeDayLabel = (s: State, d: number) =>
  d - s.clock.day === 1 ? "tomorrow" : dowName(d, true);
// The water dial is hidden in year 1 until Old Moss's creak lesson; in years 2+ it is live from Moving Day.
export const dialOpen = (s: State) =>
  s.clock.year > 1 || !GT.regimeHiddenUntilCreak || !!s.unlocks.dial;
