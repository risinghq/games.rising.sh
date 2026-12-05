// What she is doing, in plain words (plan §3.12, rulings R11): no "file · soak · heat mat", no jargon before its lesson.
import { T } from "../../sim/tuning.js";
import { label as dateLabel, dayOf, dowName } from "../../sim/calendar.js";
import { estText } from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { fill } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { GiantPlant } from "../../sim/state.js";

// "today", "tomorrow", "Thu" or "Jul 2": how far off a day is, in words
export const dayWord = (s: State, d: number) =>
  d <= s.clock.day
    ? "today"
    : d === s.clock.day + 1
      ? "tomorrow"
      : d - s.clock.day < 7
        ? dowName(d, true)
        : dateLabel(d);
const onDay = (s: State, d: number) => {
  const w = dayWord(s, d);
  return w === "today" || w === "tomorrow" ? w : `on ${w}`;
};

/** A big line and a sub-line for the plant's stage. */
export function stageLine(s: State, p: GiantPlant): (string | undefined)[] {
  const d = s.clock.day,
    S = CL.stage,
    g = s.giant;
  switch (p.stage) {
    case "tin":
      return S.tin;
    case "started":
      return ["On the heat mat", CL.tin.started];
    case "sprout":
      return g.moving
        ? [
            S.sproutPicked[0],
            fill(S.sproutPicked[1] ?? "", { date: onDay(s, g.moving.day) }),
          ]
        : [
            S.sprout[0],
            fill(S.sprout[1] ?? "", {
              date: dateLabel(Math.max(d, dayOf(T.story.y1.moving))),
            }),
          ];
    case "seedling":
      return p.rootedDay != null && d < p.rootedDay
        ? [
            S.sulking[0],
            fill(S.sulking[1] ?? "", { date: dayWord(s, p.rootedDay) }),
          ]
        : S.seedling;
    case "vine":
      return [
        S.vine[0],
        fill(S.vine[1] ?? "", { date: dateLabel(p.flowerDay ?? d) }),
      ];
    case "flower":
      return S.flower;
    case "set":
      return (p.cullDay ?? 0) > d
        ? [S.set[0], fill(S.set[1] ?? "", { n: (p.cullDay ?? 0) - d })]
        : S.setNow;
  }
  if (p.split === "blowout")
    return [
      "The One That Got Away",
      `Split on ${dateLabel(p.splitDay ?? 0)}. ${p.seedsOk ? "Her seeds may still be good." : "Too young for good seeds."}`,
    ];
  const last = p.measures.at(-1),
    prev = p.measures.at(-2);
  const per =
    last && prev
      ? Math.round((last.est - prev.est) / Math.max(1, last.day - prev.day))
      : null;
  return [
    p.est ? estText(p.est) : "Not taped yet",
    `Day ${s.clock.day - (p.setDay ?? 0)} since she took${per != null ? ` · ${per >= 0 ? "+" : "−"}${Math.abs(per)} lb a day lately` : ""}${p.cracked ? " · cracked" : ""}`,
  ];
}
