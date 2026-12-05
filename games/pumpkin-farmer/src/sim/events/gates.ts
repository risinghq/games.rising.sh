// The director's gates: cooldowns, caps, spacing, pity and share.
import { T } from "../tuning.js";
import { introNear } from "../story.js";
import type { State, Ctx, DirectorEvent } from "../types.js";
import { E, weekendNow } from "./ctx.js";

export const yearCount = (s: State, id: string) => s.events.year[id] || 0;
export const seenRecent = (s: State, id: string) =>
  (s.events.byYear[s.clock.year]?.[id] || 0) +
  (s.events.byYear[s.clock.year - 1]?.[id] || 0);

export function cooledDown(s: State, ev: DirectorEvent) {
  const L = s.events.last[ev.id];
  if (!L) return true;
  if (
    ev.cooldownDays &&
    L.y === s.clock.year &&
    s.clock.day - L.d < ev.cooldownDays
  )
    return false;
  if (
    ev.cooldownTicks &&
    L.y === s.clock.year &&
    L.d === s.clock.day &&
    (s.clock.clock1x - L.t) * T.calendar.weekend.ticksPerSecond <
      ev.cooldownTicks
  )
    return false;
  return true;
}
// (a visitor's yearly cap may grow with the farm: capByYear [year 1, year 2, ...], capYear being its largest)
const capOf = (s: State, ev: DirectorEvent) =>
  ev.capByYear
    ? ev.capByYear[Math.min(s.clock.year, ev.capByYear.length) - 1]
    : ev.capYear;
export function capped(s: State, ev: DirectorEvent) {
  const cap = capOf(s, ev);
  return (
    (ev.capYear != null && cap != null && yearCount(s, ev.id) >= cap) ||
    (ev.capSeason != null && (s.events.season[ev.id] || 0) >= ev.capSeason)
  );
}

// The §10 spacing rule for random notables at the current moment, in 1x-seconds. With ctx, a year-1 growing day also
// keeps a surprise from landing just before a lesson (design §3: one new thing at a time).
export function spacingOk(s: State, ctx: Ctx) {
  const now = s.clock.clock1x,
    wk = weekendNow(s);
  const lastN = s.events.lastNotable1x,
    lastI = s.story.lastIntro1x;
  if (lastN != null && now - lastN < (wk ? E.gap.weekend : E.gap.grow))
    return false;
  // [A] a notable keeps the same gap from the last delight (rulings R10: never more than 2 surprises in any 60 s)
  if (
    s.events.lastDelight1x != null &&
    now - s.events.lastDelight1x < (wk ? E.gap.weekend : E.gap.grow)
  )
    return false;
  if (lastI != null && now - lastI < E.afterIntro) return false;
  if (s.clock.year === 1) {
    // year 1: the director only fills gaps between intros
    const last = Math.max(lastN ?? -Infinity, lastI ?? -Infinity);
    if (last > -Infinity && now - last < E.y1Gap) return false;
    if (
      ctx &&
      s.clock.phase === "grow" &&
      introNear(s, ctx, T.story.chatterGap1x)
    )
      return false;
  }
  return true;
}
export function pityOn(s: State) {
  const since = s.clock.clock1x - (s.events.lastNotable1x ?? 0);
  return since > (weekendNow(s) ? E.pity.weekend : E.pity.grow);
}
// "No event type may exceed 25% of a year's notables": judged against a full year (at least the 13-notable target),
// not the year so far, so a type may repeat early but never more than ~3 times in an ordinary year.
export function shareOk(s: State, id: string) {
  const n = yearCount(s, id);
  return (
    n === 0 ||
    n + 1 <=
      E.maxShare * Math.max(E.target.notablesPerYear[0], s.events.notables + 1)
  );
}

export function record(s: State, ev: DirectorEvent) {
  const E2 = s.events,
    y = s.clock.year;
  E2.last[ev.id] = { y, d: s.clock.day, t: s.clock.clock1x };
  E2.count[ev.id] = (E2.count[ev.id] || 0) + 1;
  E2.year[ev.id] = (E2.year[ev.id] || 0) + 1;
  E2.season[ev.id] = (E2.season[ev.id] || 0) + 1;
  const by = (E2.byYear[y] ||= {});
  by[ev.id] = (by[ev.id] || 0) + 1;
  if (ev.cls === "notable") {
    E2.notables++;
    E2.lastNotable1x = s.clock.clock1x;
  }
  E2.log.push({
    y,
    d: s.clock.day,
    m: s.clock.minute,
    t: s.clock.clock1x,
    id: ev.id,
    cls: ev.cls,
  });
  if (E2.log.length > E.logKeep) E2.log.splice(0, E2.log.length - E.logKeep);
}
