// The clock: day steps, weekend ticks and the real-time app clock.
import cal, { isWeekend, secondsPerDay } from "../calendar.js";
import type { OutEvent, State } from "../types.js";
import { BEAT_PHASES } from "./core.js";
import { makeCtx } from "./ctx.js";
import { endDay, stepTick } from "./phases.js";
import { syncSub } from "./speed.js";

// ------------------------------------------------------------ the clock
export const isBlocked = (s: State) =>
  s.story.cards.length > 0 || BEAT_PHASES.has(s.clock.phase);
// An intro's dialogue holds the real-time clock until it is read, and so does a hands-on close-up while it is open (bots and
// advanceDays ignore both).
export const isHeld = (s: State) =>
  !!s.clock.hands || s.story.dialog.some((d) => d.pause);
const weekendDay = (s: State) =>
  s.clock.phase === "october" && isWeekend(s.clock.day);
const dayStepping = (s: State) =>
  s.clock.phase === "grow" ||
  (s.clock.phase === "october" && !isWeekend(s.clock.day));

// Non-weekend days only; stops early at a blocking card, a phase boundary or the start of a weekend day.
export function advanceDays(s: State, n = 1) {
  const out: OutEvent[] = [],
    ctx = makeCtx(s, out);
  for (let i = 0; i < n; i++) {
    if (isBlocked(s) || !dayStepping(s)) break;
    const ph = s.clock.phase;
    endDay(s, ctx);
    if (s.clock.phase !== ph || !dayStepping(s)) break;
  }
  syncSub(s);
  return out;
}

// Weekend minutes only; stops early at a blocking card or when the day ends.
export function advanceTicks(s: State, n = 1) {
  const out: OutEvent[] = [],
    ctx = makeCtx(s, out);
  for (let i = 0; i < n; i++) {
    if (isBlocked(s) || !weekendDay(s)) break;
    const d = s.clock.day;
    stepTick(s, ctx);
    if (s.clock.day !== d || s.clock.phase !== "october") break;
  }
  syncSub(s);
  return out;
}

// The app clock: spends realDt x speed 1x-seconds on day steps (calendar.secondsPerDay) or weekend ticks
// (6 per second). Stops at blockers, held dialogue, and whenever the speed or phase changes mid-frame.
export function tickReal(s: State, realDt: number) {
  const out: OutEvent[] = [];
  const c = s.clock;
  if (!(realDt > 0) || c.speed === 0 || isBlocked(s) || isHeld(s)) return out;
  const ctx = makeCtx(s, out);
  let budget = Math.min(realDt, 1) * c.speed;
  for (let guard = 0; budget > 1e-9 && guard < 20000; guard++) {
    if (isBlocked(s) || isHeld(s) || c.speed === 0) break;
    const speed = c.speed,
      phase = c.phase;
    if (weekendDay(s)) {
      const need = (1 - c.acc) / cal.TICKS_PER_SECOND;
      if (budget < need) {
        c.acc += budget * cal.TICKS_PER_SECOND;
        break;
      }
      budget -= need;
      c.acc = 0;
      stepTick(s, ctx);
    } else if (dayStepping(s)) {
      const spd = secondsPerDay(c.day),
        need = (1 - c.dayFrac) * spd;
      if (budget < need) {
        c.dayFrac += budget / spd;
        break;
      }
      budget -= need;
      endDay(s, ctx);
    } else break;
    if (c.speed !== speed || c.phase !== phase) break;
  }
  syncSub(s);
  return out;
}
