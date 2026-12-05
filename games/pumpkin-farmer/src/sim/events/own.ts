// The cross-cutting catalogue: weather and sea events.
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { PLACES } from "../layout.js";
import { LINES, line, fresh } from "../story.js";
import { HAL, heatCount } from "../lines-mischief.js";
import type { State, Ctx, DirectorEvent } from "../types.js";
import { activate } from "./active.js";
import { CAT, growing, inMonths } from "./ctx.js";

// ------------------------------------------------------------ cross-cutting catalogue (weather and sea)
export const OWN: DirectorEvent[] = [
  {
    // Marlene packs her bags: a toast on the first day of every heat wave (the season slice adds the crowd).
    id: "heat_wave",
    cls: "notable",
    per: "day",
    urgent: true,
    when: (s: State) =>
      (growing(s) || s.clock.phase === "october") &&
      s.weather.heat > 0 &&
      !s.weather.days[s.clock.day - 1]?.heat,
    rate: () => 1,
    // [A] Hal never says the same heat line twice in a row (plan §3.1: heatToday x9, fresh() with a keyed pick)
    text: (s: State) => {
      if (s.clock.phase === "october") return LINES.hal.heatSeason;
      const t = fresh(
        s,
        makeRng(hash32(s.seed, s.clock.year, s.clock.day, "heatToday")),
        "hal.heatToday",
        HAL.heatToday,
      );
      return t == null ? null : line(s, t, { n: heatCount(s) });
    },
    fire(s: State, ctx: Ctx) {
      let end = s.clock.day;
      while (s.weather.days[end + 1]?.heat) end++;
      activate(s, { id: "heat_wave", until: end });
      ctx.alert("heat_wave", { cls: "heat", speaker: "hal" }); // auto-slow; the event toast carries Hal's line
    },
  },
  {
    // Quarter Sun Day: f under 0.08 in summer. Giant growth x1.15 and sunscald x2 today (giant slice reads isActive).
    id: "quarter_sun",
    cls: "notable",
    per: "day",
    urgent: true,
    cooldownDays: CAT.quarter_sun.cooldown,
    capYear: CAT.quarter_sun.cap,
    when: (s: State) =>
      growing(s) &&
      inMonths(s, CAT.quarter_sun.months) &&
      s.weather.f < CAT.quarter_sun.f &&
      !s.weather.heat,
    rate: () => 1,
    fire(s: State) {
      activate(s, { id: "quarter_sun", until: s.clock.day });
    },
  },
  {
    // [A] The growing-season whale, a delight (plan §3.2): she rolls and spouts off the bluff on a clear day (Marlene's out),
    // a ✦ pin over her; tap it to log her. (The weekend crowd version is the season slice's own whale_weekend.)
    id: "whale",
    cls: "delight",
    per: "day",
    cooldownDays: CAT.whale.cooldown,
    capYear: CAT.whale.capGrow,
    when: (s: State) =>
      growing(s) && inMonths(s, CAT.whale.months) && s.weather.f < CAT.whale.f,
    base: (s: State) => growing(s) && inMonths(s, CAT.whale.months),
    cause: (s: State) => (s.weather.f < CAT.whale.f ? "clear" : null),
    rate: (s: State) =>
      s.clock.year === 1 ? CAT.whale.y1Rate : CAT.whale.rate,
    fire(s: State, ctx: Ctx) {
      activate(s, {
        id: "whale",
        until: s.clock.day + CAT.whale.tapDays,
        x: PLACES.whale.x,
        z: PLACES.whale.z,
      });
      ctx.emit({ type: "sound", name: "foghorn" });
      return {
        at: { x: PLACES.whale.x, y: 0.5, z: PLACES.whale.z },
        label: "A whale!",
      };
    },
    look(s: State, ctx: Ctx) {
      const n = (s.events.logbook.whales = (s.events.logbook.whales || 0) + 1);
      ctx.story("whale", 5, { n });
      ctx.emit({ type: "sound", name: "plink" });
      return { caption: ctx.line(LINES.events.whaleLogged, { n }) };
    },
  },
];
