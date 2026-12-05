// Events owned here (design §10).
import { T } from "../tuning.js";
import { isWeekend } from "../calendar.js";
import { LINES, line } from "../story.js";
import * as giant from "../giant.js";
import type { SimModule } from "../types.js";
import { L, RV, WO, gagLine } from "./ctx.js";
import { heistInterest } from "./rivals.js";
import { mainPlant } from "./speech.js";

// ------------------------------------------------------------ events owned here (design §10)
export const EVENTS: NonNullable<SimModule["events"]> = [
  {
    // every weigh-off: the raccoons' escalating disguise (fired at their weigh-in; legitimate from year 5)
    id: "raccoon_entry",
    cls: "story",
    per: "day",
    capYear: 1,
    quiet: true,
    when: () => false,
    rate: () => 0, // the panel tells it
    text: (s) =>
      s.clock.year >= (RV.raccoons.legitFromYear ?? Infinity)
        ? L.gag.legit
        : gagLine(s.clock.year).note,
    fire(s, ctx) {
      if (s.clock.year < (RV.raccoons.legitFromYear ?? Infinity))
        ctx.story("raccoonEntry", LINES.crier.raccoonEntry.score, {
          DISGUISE: gagLine(s.clock.year).headline,
        });
    },
  },
  {
    // October weekdays, Y2+: raccoon kits caught measuring your giant "for school" (foreshadows the Night Watch)
    id: "heist_scouts",
    cls: "minor",
    per: "day",
    capYear: 1,
    when: (s) =>
      s.clock.phase === "october" &&
      !isWeekend(s.clock.day) &&
      s.clock.year >= T.events.cat.heist_scouts.fromYear &&
      giant.enterable(s).length > 0 &&
      heistInterest(s) >= T.events.cat.heist_scouts.interest,
    rate: () => WO.scouts.rate,
    text: (s) =>
      line(s, LINES.events.heist_scouts, {
        name: mainPlant(s)?.name || "your giant",
      }),
    fire(_s, ctx) {
      ctx.story("scouts", 6, {});
    },
  },
];
