// Phases and the day cycle.
import cal, {
  isWeekend,
  secondsPerDay,
  OPEN,
  CLOSE,
  EVE,
} from "../calendar.js";
import { MODULES } from "../modules.js";
import * as story from "../story.js";
import { runDirector } from "../events.js";
import type { State, Ctx, Hook } from "../types.js";
import { EVE_MINUTE, HOOKS, OCT1, r3, r6, reseed } from "./core.js";
import { syncSub } from "./speed.js";

// ------------------------------------------------------------ phases and the day cycle
export function setPhase(s: State, ctx: Ctx, to: string) {
  const from = s.clock.phase;
  if (from === to) return;
  s.clock.phase = to;
  if (s.clock.speed > 4) s.clock.speed = 1; // Skip stops at a phase start
  for (const phase of HOOKS.phase) phase(s, ctx, from, to);
  syncSub(s);
  ctx.emit({ type: "phase", from, to });
}

const runHooks = (list: Hook[], s: State, ctx: Ctx) => {
  for (const fn of list) fn(s, ctx);
};

export function beginDay(s: State, ctx: Ctx) {
  const c = s.clock;
  c.dayFrac = 0;
  c.acc = 0;
  c.minute = c.phase === "october" && isWeekend(c.day) ? OPEN : 0;
  syncSub(s);
  // a Skip with a target (the Next-stop chip) ends on its day; a target outlives no Skip
  if (c.skipTo != null && (c.speed <= 4 || c.day >= c.skipTo)) {
    if (c.speed > 4) c.speed = 1;
    c.skipTo = null;
  }
  runHooks(HOOKS.dayStart, s, ctx);
  ctx.emit({ type: "day", day: c.day });
  story.runBeats(s, ctx);
  runDirector(s, ctx, "day");
  story.runMoments(s, ctx);
}

export function endDay(s: State, ctx: Ctx) {
  const c = s.clock;
  runHooks(HOOKS.dayEnd, s, ctx);
  if (!(c.phase === "october" && isWeekend(c.day)))
    c.clock1x = r3(c.clock1x + secondsPerDay(c.day));
  else c.clock1x = r3(c.clock1x); // weekend ticks already counted (drift-free: 480 x 1/6 s is 80 s)
  ctx.emit({ type: "dayEnd", day: c.day });
  if (c.phase === "october" && c.day >= EVE) {
    // W4 Sunday closes: the eve of the weigh-off
    c.minute = EVE_MINUTE;
    c.dayFrac = 0;
    setPhase(s, ctx, "weighoff");
    return;
  }
  c.day++;
  if (c.phase === "grow" && c.day >= OCT1) setPhase(s, ctx, "october");
  beginDay(s, ctx);
}

export function stepTick(s: State, ctx: Ctx) {
  const c = s.clock;
  runHooks(HOOKS.tick, s, ctx);
  story.runBeats(s, ctx);
  runDirector(s, ctx, "tick");
  if (s.story.moments.length) story.runMoments(s, ctx);
  c.minute++;
  c.clock1x = r6(c.clock1x + cal.tickSeconds);
  if (c.minute >= CLOSE) endDay(s, ctx);
}

export function beginYear(s: State, ctx: Ctx) {
  const c = s.clock;
  Object.assign(c, {
    year: c.year + 1,
    day: 0,
    minute: 0,
    dayFrac: 0,
    clock1x: 0,
    acc: 0,
    speed: 1,
    prevSpeed: 1,
  });
  s.meta.firstPlay = false;
  reseed(s);
  for (const m of MODULES) m.newYear?.(s, ctx);
  setPhase(s, ctx, "grow");
  beginDay(s, ctx);
}
