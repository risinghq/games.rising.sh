// Onboarding beats (design §3): ordering, pinning and running them.
import { T } from '../tuning.js';
import { dayOf, realSeconds } from '../calendar.js';
import type { Beat, SimModule, State, Ctx } from '../types.js';
import { setInBeat } from './dialogue.js';
import { momentWaiting } from './moments.js';

// ------------------------------------------------------------ onboarding beats
// Beats: { id, year?, years?: [a, b], order?, gap?: false, urgent?(s), at?, pin?, when(s, ctx), run(s, ctx) }, declared by
// the module that owns the system. at: the trigger date ('Sep 1'), so chatter keeps clear before it is due; pin: the
// date can't move (the story leans on it), so it goes first when due and the other intros make way in the gap before it.
// Due beats run one at a time in (year, order, declaration) order, at least introGap1x of 1x clock apart while the clock
// is running; beat-driven phases (weigh-off, winter) are paced by the player instead.
// gap: false beats (toast-only lessons) neither wait for nor reset the gap. An urgent(s) beat explains something that
// is happening right now (a live creak), so it skips the wait but still resets the gap for the intros after it.
export type Ordered = Beat & { k: number };
export const beatCache = new WeakMap<readonly SimModule[], Ordered[]>();
export function allBeats(modules: readonly SimModule[]) {
  let list = beatCache.get(modules);
  if (!list) {
    // one object shape for every beat (runBeats walks them every weekend minute)
    list = modules.flatMap((m, mi) => (m.beats ?? []).map((b, bi) => ({ id: b.id, year: b.year, years: b.years, order: b.order,
      gap: b.gap, urgent: b.urgent, at: b.at, pin: b.pin, soon: b.soon, when: b.when, run: b.run, road: b.road, est: b.est, k: mi * 100 + bi })));
    list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.k - b.k);
    beatCache.set(modules, list);
  }
  return list;
}
export const yearOk = (b: Beat, y: number) => (b.years ? y >= b.years[0] && y <= b.years[1] : b.year === undefined || b.year === y);
export const clocked = (s: State) => s.clock.phase === 'grow' || s.clock.phase === 'october';
// allBeats(modules) narrowed to one year, in the same order (runBeats walks it every weekend minute).
export const yearBeatCache = new WeakMap<readonly SimModule[], Map<number, Beat[]>>();
export function beatsOfYear(modules: readonly SimModule[], y: number) {
  let byYear = yearBeatCache.get(modules);
  if (!byYear) yearBeatCache.set(modules, (byYear = new Map()));
  let list = byYear.get(y);
  if (!list) byYear.set(y, (list = allBeats(modules).filter((b) => yearOk(b, y))));
  return list;
}
export const pinCache = new WeakMap<readonly SimModule[], Map<number, Beat[]>>();
export function pinsOfYear(modules: readonly SimModule[], y: number) {
  let byYear = pinCache.get(modules);
  if (!byYear) pinCache.set(modules, (byYear = new Map()));
  let list = byYear.get(y);
  if (!list) byYear.set(y, (list = beatsOfYear(modules, y).filter((b) => b.pin)));
  return list;
}

export function runBeats(s: State, ctx: Ctx, beats?: readonly Beat[]) {
  if (s.clock.hands) return null;                    // a hands-on close-up is open: lessons wait until it closes
  const now = s.clock.clock1x, last = s.story.lastIntro1x, y = s.clock.year, done = s.story.beats;
  const gapOk = !clocked(s) || last == null || now - last >= T.story.introGap1x - 1e-9;
  const list = beats ?? beatsOfYear(ctx.modules, y), pins = beats ? beats.filter((b) => b.pin) : pinsOfYear(ctx.modules, y);
  let soon: boolean | undefined;                     // a pinned date is less than an intro gap away (computed lazily)
  // pinned beats (dates the story can't move: Hal's shade warning the day before the scripted heat) go first when due,
  // then the rest in order (one walk over both lists: runBeats runs every weekend minute)
  for (const [pinned, b] of [...pins.map((b) => [true, b] as const), ...list.map((b) => [false, b] as const)]) {
    if ((b.pin && !pinned) || done[b.id] !== undefined || (beats && !yearOk(b, y))) continue;
    if (!b.when(s, ctx)) continue;
    if (b.gap !== false && !b.urgent?.(s)) {
      if (!gapOk) return null;                       // held by spacing: fires as soon as the gap allows
      if (!pinned && (soon ??= pinnedSoon(s, pins))) return null;   // makes way for a pinned date
    }
    s.story.beats[b.id] = now;
    if (b.gap !== false) s.story.lastIntro1x = now; else s.story.lastChatter1x = now;   // a toast-only lesson is chatter
    setInBeat(b.id);
    try { b.run(s, ctx); } finally { setInBeat(null); }
    if (s.clock.speed > 4) s.clock.speed = 1;        // Skip stops at a beat
    ctx.emit({ type: 'beat', id: b.id });
    return b.id;
  }
  return null;
}
export function pinnedSoon(s: State, pins: readonly Beat[]) {
  if (!clocked(s) || !pins.length) return false;
  const d = s.clock.day;
  for (const b of pins) {
    const t = atDay(s, b);
    if (t == null || s.story.beats[b.id] !== undefined) continue;
    if (t > d && realSeconds(d, t) < T.story.introGap1x - 1e-9) return true;
  }
  return false;
}
// A beat's trigger day: `at` is a date ('Sep 1') or, for a lesson that follows the plant, a function of the state
// (the giant's first flower) that returns a sim day or null while it is not known yet.
export function atDay(s: State, b: Beat) {
  if (b.at == null) return null;
  return typeof b.at === 'function' ? b.at(s) ?? null : dayOf(b.at);
}
// Scripted teaching events (the W3 heat wave, the W3 lost joey) count as intros for spacing.
export function markIntro(s: State) { s.story.lastIntro1x = s.clock.clock1x; }
// Unprompted chatter (a tip, the kelp wash-up, the honey toast) keeps clear of other chatter too.
export function markChatter(s: State) { s.story.lastChatter1x = s.clock.clock1x; }
// Does an intro (a beat with spacing) wait to fire right now, or fall within `ahead` 1x-seconds? A beat may declare
// `at`, its trigger date ('Sep 12'), so chatter can keep clear of it before it is due.
// (A toast-only lesson counts here too: it is a new thing for the player, and Old Moss waits for it.)
export function introNear(s: State, ctx: Ctx, ahead = T.story.chatterGap1x, self: string | null = null) {
  const d = s.clock.day, done = s.story.beats;
  for (const b of beatsOfYear(ctx.modules, s.clock.year)) {
    if (done[b.id] !== undefined || b.id === self) continue;
    const t = atDay(s, b);
    if (t != null && t > d && realSeconds(d, t) < ahead) return true;
    if (clocked(s) && b.when(s, ctx)) return true;
  }
  return false;
}
// Old Moss's tips and other unprompted chatter keep clear of the lessons (design §3: one new thing at a time): not in
// the chatterGap1x after an intro, nor in the chatterGap1x before a dated one, nor while one waits for its slot, nor
// while a lesson that waits on the farm (the first dry week) says it may come any day now (its `soon(s)`).
// A moment waiting in the queue has the next window: chatter that isn't queued (a tip, a lapse line) makes way for it.
export function quietForChatter(s: State, ctx: Ctx, self: string | null = null) {
  return quietWindow(s, ctx, self) && !momentWaiting(s);
}
// (exported for the delight lane: a year-1 slot's delight takes the next window even while lower-prio moments wait)
export function quietWindow(s: State, ctx: Ctx, self: string | null = null) {
  const last = s.story.lastIntro1x, chat = s.story.lastChatter1x, gap = T.story.chatterGap1x, now = s.clock.clock1x;
  if ((last != null && now - last < gap) || (chat != null && now - chat < gap)) return false;
  if (introNear(s, ctx, gap, self)) return false;
  if (!clocked(s)) return true;
  const done = s.story.beats;
  return !beatsOfYear(ctx.modules, s.clock.year).some((b) => b.soon && done[b.id] === undefined && b.id !== self && b.soon(s, ctx));
}
