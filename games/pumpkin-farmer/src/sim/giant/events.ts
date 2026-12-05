// Events owned here (design §10).
import { monthOf } from "../calendar.js";
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { PLACES } from "../layout.js";
import { LINES, line, fresh } from "../story.js";
import { isActive, activate } from "../events.js";
import { EDNA, MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { SimModule, State, Ctx } from "../types.js";
import { CAT, GL } from "./ctx.js";
import { mainAlive } from "./plants.js";
import { mossTip } from "./tips.js";

// ------------------------------------------------------------ events owned here (design §10)
const inMonths = (s: State, months: string | string[]) =>
  months.includes(monthOf(s.clock.day));
const afterBreak = (s: State) => {
  const y = s.weather.days[s.clock.day - 1];
  return !!y && (y.rain || (y.heat && !s.weather.heat));
};
export const EVENTS: NonNullable<SimModule["events"]> = [
  {
    // kelp on the beach: tap within 2 days for a week of free kelp tea. Year 1's first one is scripted for Aug 18.
    id: "kelp",
    cls: "notable",
    per: "day",
    cooldownDays: CAT.kelp.cooldown,
    capYear: CAT.kelp.cap,
    when: (s: State) =>
      s.clock.phase === "grow" &&
      inMonths(s, CAT.kelp.months) &&
      !!s.unlocks.feed &&
      !!mainAlive(s) &&
      !isActive(s, "kelp") &&
      !(s.clock.year === 1 && !s.events.year.kelp), // year 1's first is the scripted one ([A] the otter's, mischief.js)
    rate: (s: State) => (afterBreak(s) ? CAT.kelp.breakRate : CAT.kelp.rate),
    // [A] the sea otter delivers every kelp bundle (plan §3.2 otter_kelp; render/mischief.js floats her in)
    text: (s: State) =>
      fresh(
        s,
        makeRng(hash32(s.seed, s.clock.year, s.clock.day, "kelp")),
        "otter.kelp",
        ML.otter.kelp,
      ),
    fire(s: State, ctx: Ctx) {
      activate(s, {
        id: "kelp",
        until: s.clock.day + CAT.kelp.tapDays,
        x: PLACES.kelp.x,
        z: PLACES.kelp.z,
      });
      ctx.alert("kelp", { cls: "event" });
    },
    tap(s: State, ctx: Ctx) {
      s.giant.kelpFree += CAT.kelp.freeDays;
      ctx.emit({ type: "toast", text: GL.kelpTaken, cls: "good" });
      ctx.emit({ type: "sound", name: "squish" });
      ctx.emit({
        type: "pop",
        x: PLACES.kelp.x,
        z: PLACES.kelp.z,
        color: 0x5d6b3a,
        n: 8,
      });
    },
  },
  {
    id: "twin_fruit",
    cls: "notable",
    per: "day",
    capYear: 1,
    when: () => false,
    rate: () => 0,
  }, // rolled at the cull
  {
    id: "record_day",
    cls: "minor",
    per: "day",
    cooldownDays: 4,
    when: () => false,
    rate: () => 0, // fired by Measure
    // [A] Edna never prints the same record-day line twice in a row (plan §3.1: x8, a keyed no-repeat pick)
    text: (s: State) => {
      const r = s.giant.lastRecord;
      return line(
        s,
        r && r.days > 1
          ? GL.recordDays
          : (fresh(
              s,
              makeRng(hash32(s.seed, s.clock.year, s.clock.day, "record_day")),
              "edna.record",
              EDNA.record,
            ) ?? ""),
        { lb: r?.lb, name: r?.name },
      );
    },
  },
  {
    id: "dedication",
    cls: "minor",
    per: "day",
    capYear: 1,
    when: () => false,
    rate: () => 0, // fired by the 10th talk
    text: (s: State) => line(s, LINES.events.dedication),
  },
  {
    id: "mutation",
    cls: "story",
    per: "day",
    capYear: 1,
    when: () => false,
    rate: () => 0, // shown by August
    text: (s: State) =>
      s.giant.mutation === "white"
        ? LINES.crier.mutation.text
        : GL.mutationStripe,
  },
  {
    // Old Moss's cryptic tips: every 18-30 days, 6 a year at most. [A] Fired only through the moments queue (mischief.js:
    // a 'tip' moment when tipDue), so a tip never lands on a lesson or another moment, and never starves behind them.
    id: "moss_tip",
    cls: "minor",
    per: "day",
    quiet: true,
    capYear: CAT.moss_tip.cap,
    when: () => false,
    rate: () => 1,
    fire: (s: State, ctx: Ctx) => mossTip(s, ctx),
  },
];
