// The delight lane (plan §3.1): what may fire, when a year-1 slot is near, and queueing a delight.
import { T } from "../tuning.js";
import { dayOf, realSeconds, secondsPerDay } from "../calendar.js";
import { next, makeRng } from "../rng.js";
import { hash32, own, entries } from "../util.js";
import {
  introNear,
  quietForChatter,
  quietWindow,
  needsMet,
  momentWaiting,
} from "../story.js";
import type { State, Ctx, DirectorEvent } from "../types.js";
import type { SlotKey } from "../state.js";
import { catalogue, type Modules } from "./catalogue.js";
import { capped, cooledDown, yearCount } from "./gates.js";

// ------------------------------------------------------------ [A] the delight lane (plan §3.1; rulings R2, R4, R10, R19)
// What the player should feel: the Cove notices the farm. Something charming turns up every minute or so of 1x clock in
// year 1 (Biscuit digs up Grandpa's old biscuit tin by 0:20, a seal in pea soup, Pamela in the sun, a possum on a grey day),
// never on top of a lesson or another surprise, never more than two in any minute, and almost always *because* of the
// weather or the farm. A ✦ pin over it says "have a look"; tapping it is a camera moment (ui/mischief.js), leaving it alone
// is always fine. Nothing here ever drops the speed; Skip stops at every delight with a pin.
//
// A delight entry (declared in its owner's `events`; the visitors are in mischief.js):
//   { id, cls: 'delight', per: 'day', needs?: [unlock flags], visit?: true (a visitor: one at a time, s.mischief.visit),
//     when(s, ctx) -> its cause holds today, base?(s, ctx) -> what a slot's fallback still needs (default: true),
//     cause?(s) -> the farm or weather state that caused it today, or null, rate(s, ctx) -> chance a day,
//     cooldownDays?, capYear?, capByYear? ([year 1, year 2, ...]: a cap that grows with the farm), chain? (see chainGapOk),
//     own?: true (a yearly event the lane hosts on its own odds, not its gap: the volunteer vine),
//     fire(s, ctx, data) -> { at: { x, y, z }, label, pin?: false (no ✦: e.g. the catchable swarm's own task pin) },
//     look?(s, ctx, pin) -> { caption?, dialog? } (the ✦ tap; it may say a line or open a bubble), leftAlone?(s, ctx, pin) }
// State: s.events.lastDelight1x, s.events.delights (this year's [{ id, d, t, cause, slot, fallback }]), s.events.slots
// ({ [slot]: { id, d, fallback } | { skipped, d } | { pending: d } }); the ✦ pin is s.mischief.pin.
// Dice are keyed (hash of seed, year, day and id): the lane never moves a stream, so every other system plays the same.
export const L = T.lane;
const laneCache = new WeakMap<Modules, DirectorEvent[]>();
export function laneList(modules: Modules) {
  let list = laneCache.get(modules);
  if (!list) {
    list = catalogue(modules).filter((ev) => ev.cls === "delight");
    laneCache.set(modules, list);
  }
  return list;
}
export const delightOf = (ctx: Ctx, id: string | undefined) =>
  laneList(ctx.modules).find((ev) => ev.id === id) || null;
export const roll = (s: State, ...k: string[]) =>
  next(makeRng(hash32(s.seed, s.clock.year, s.clock.day, "lane", ...k)));
export const lastSurprise = (s: State) =>
  Math.max(s.events.lastDelight1x ?? -1e9, s.events.lastNotable1x ?? -1e9);
const SLOTS = entries(L.y1.slots).map(([k, [[a, b], ids]]) => ({
  k,
  d0: dayOf(a),
  d1: dayOf(b),
  ids,
}));

// Could the lane put up a delight today? slot: a year-1 slot's delight, which needs only the quiet window (12 s clear of
// lessons and the last moment) and its own shorter gap: it goes before chatter that is waiting (rulings R2).
// A slot's delight goes before chatter that is waiting (Old Moss's tips, tallies, receipts: prio below T.lane.slotYield) but
// makes way for a sowing day, a First, a tape or a note; on the window's last day ('last') it goes first, whatever waits.
// (a moment queued with the slot's own merge key, `slot${k}`, rides with it: Grandpa's first note on Biscuit's dig)
const slotKey = (k: SlotKey) => `slot${k}`;
const waitingAbove = (s: State, prio: number, rider: string | null = null) =>
  s.story.moments.some(
    (m) =>
      m.kind !== "toast" && m.prio >= prio && (!rider || m.merge !== rider),
  );
export function laneOk(
  s: State,
  ctx: Ctx,
  slot: boolean | "last" = false,
  anyGap = false,
  rider: string | null = null,
) {
  if (s.clock.phase !== "grow" || s.clock.hands) return false;
  if (
    s.story.cards.length ||
    s.story.dialog.some((d) => d.pause) ||
    s.mischief?.pin
  )
    return false;
  const quiet = !slot
    ? quietForChatter(s, ctx)
    : quietWindow(s, ctx) &&
      (slot === "last" || !waitingAbove(s, L.slotYield, rider));
  if (!quiet) return false;
  if (anyGap) return true; // (the caller checks each entry's gap: chains)
  // (a slot's gap counts from the last delight: a heat wave's or Quarter Sun Day's toast is the weather's, and notables that
  // aren't urgent already keep the director's gap from delights; it still never crowds a minute, crowdOk)
  if (slot)
    return (
      s.clock.clock1x - (s.events.lastDelight1x ?? -1e9) >=
        L.slotGap1x - 1e-9 && crowdOk(s)
    );
  return s.clock.clock1x - lastSurprise(s) >= laneGap(s) - 1e-9 && crowdOk(s);
}
export const laneGap = (s: State) =>
  s.clock.year === 1 ? L.gap1x.y1 : L.gap1x.later;
// Rulings R10, year 1: never more than two surprises in any 60 s. The weather's urgent news (a heat wave, Quarter Sun Day)
// keeps no gap at all, and a slot's delight or the vine's look only a short one, so the lane keeps the rule itself: a delight
// comes only when at most one other surprise came in the last crowd1x. (Years 2+ are spaced by the lane's long gap, and the
// skunks' chain right after a heat wave is the point there.)
export const crowdOk = (s: State) =>
  s.clock.year > 1 ||
  s.events.log.reduce(
    (n, e) =>
      n +
      (e.y === s.clock.year &&
      (e.cls === "notable" || e.cls === "delight") &&
      s.clock.clock1x - e.t < L.crowd1x - 1e-9
        ? 1
        : 0),
    0,
  ) <= 1;
// A chain (the skunks are the heat wave's: chain 'heat_wave') keeps the lane's gap from the last delight only: the notable it
// follows is its cause, not a rival surprise.
export const chainGapOk = (s: State, ev: DirectorEvent) =>
  !ev.chain ||
  s.clock.clock1x - (s.events.lastDelight1x ?? -1e9) >= laneGap(s) - 1e-9;
// "No id over 20% of a year's delights", judged against a full year (at least share.of), with a floor of share.floor.
function laneShareOk(s: State, id: string) {
  const n = yearCount(s, id),
    S = L.share;
  return (
    n + 1 <=
    Math.max(
      S.floor,
      Math.ceil(S.max * Math.max(S.of, s.events.delights.length + 1)),
    )
  );
}
// Can this delight come today? fallback: a slot's last resort, without its weather precondition (base instead of when),
// and never an id already seen this year (rulings R4: no otter waving three times before July).
export function eligible(
  s: State,
  ctx: Ctx,
  ev: DirectorEvent,
  fallback = false,
) {
  if (
    !needsMet(s, ev.needs) ||
    capped(s, ev) ||
    (!fallback && !cooledDown(s, ev)) ||
    !laneShareOk(s, ev.id)
  )
    return false;
  if (ev.visit && s.mischief?.visit) return false;
  if (fallback)
    return !yearCount(s, ev.id) && (ev.base ? ev.base(s, ctx) : true);
  return !!ev.when?.(s, ctx);
}
// A year-1 slot opens within the pin's life: a random delight now would still hold the ✦ (or its visitor) when it opens.
export function slotSoon(s: State) {
  if (s.clock.year !== 1) return false;
  const d = s.clock.day;
  return SLOTS.some(
    (x) =>
      !s.events.slots[x.k] && x.d0 >= d && realSeconds(d, x.d0) < L.slotHold1x,
  );
}
// A year-1 slot is open, or opens within a chatter gap: Old Moss's tips hold off (plan §3.1: on a slot's days the lane goes
// before chatter), so a tip never takes the quiet window a slot is waiting for.
export function slotNear(s: State) {
  if (s.clock.year !== 1 || s.clock.phase !== "grow" || !s.events.slots)
    return false;
  const d = s.clock.day;
  return SLOTS.some(
    (x) =>
      !s.events.slots[x.k] &&
      d <= x.d1 &&
      (d >= x.d0 || realSeconds(d, x.d0) < T.story.chatterGap1x),
  );
}

// Year 1's slots (plan §3.1, §4): in each window the first id whose cause holds fires on the first quiet day; on the last
// day the slot's last id fires without its weather (a fallback); a window that already had a delight is filled; a window
// with no quiet day is skipped and logged. Returns true while a slot owns today (random delights wait).
export function slotPass(s: State, ctx: Ctx) {
  const d = s.clock.day,
    S = s.events.slots;
  for (const x of SLOTS) {
    if (S[x.k] || d < x.d0) continue;
    if (d > x.d1) {
      skipSlot(s, ctx, x.k, x.d1);
      continue;
    }
    const had = s.events.delights.find((e) => e.d >= x.d0 && e.d <= d);
    if (had) {
      S[x.k] = { id: had.id, d: had.d, filled: true };
      continue;
    }
    // today is the slot's last chance (it goes first, whatever waits; its fallback if nothing has its cause today): its last
    // day; or today's window is open and the slot has waited out its patience for a cause (a sowing day can close the rest
    // of a window without warning: the watering lesson says it's coming); or the window won't reopen in time: a lesson is
    // due tomorrow or so, or a moment is waiting that
    // would take today's window and the next would open after the slot's last day or too near a lesson. A slot is skipped
    // (and logged) only when its last day can't pass.
    const gap = T.story.chatterGap1x,
      rider = slotKey(x.k),
      final = d === x.d1;
    const last =
      final ||
      (quietWindow(s, ctx) &&
        (d >= x.d0 + (x.d1 - x.d0) * (own(L.patience, x.k) ?? L.patience.all) ||
          introNear(s, ctx, gap + secondsPerDay(d)) ||
          (momentWaiting(s) &&
            (realSeconds(d, x.d1) < gap ||
              introNear(s, ctx, 2 * gap + secondsPerDay(d))))));
    if (!laneOk(s, ctx, last ? "last" : true, false, rider)) {
      if (final) skipSlot(s, ctx, x.k, d);
      return true;
    }
    for (const id of x.ids) {
      const ev = delightOf(ctx, id);
      if (ev && eligible(s, ctx, ev)) {
        queueDelight(s, ctx, ev, { slot: x.k });
        return true;
      }
    }
    if (last) {
      const fb = delightOf(ctx, x.ids.at(-1));
      if (fb && eligible(s, ctx, fb, true))
        queueDelight(s, ctx, fb, { slot: x.k, fallback: true });
      else skipSlot(s, ctx, x.k, d);
    }
    return true;
  }
  return false;
}
// A delight goes through the moments queue (rulings R2) at the highest prio: the window is open, so it shows this morning.
export function queueDelight(
  s: State,
  ctx: Ctx,
  ev: DirectorEvent,
  {
    slot = null,
    fallback = false,
  }: { slot?: SlotKey | null; fallback?: boolean },
) {
  // (a fallback carries its cause only if its own cause() holds today: each cause() checks its weather or farm state)
  const cause = ev.cause?.(s) ?? null;
  const m = ctx.moment({
    id: `delight:${ev.id}`,
    kind: "delight",
    handler: "delight",
    maxWaitDays: 0,
    stop: true,
    merge: slot ? slotKey(slot) : null,
    data: { id: ev.id, slot, fallback, cause },
  });
  if (m && slot) {
    s.events.slots[slot] = { pending: s.clock.day };
    // its riders queued on an earlier day of the window join its beat (moments merge only within a day)
    const q = s.story.moments,
      key = slotKey(slot);
    for (const r of q.filter((x) => x !== m && x.merge === key)) {
      m.with.push(r, ...r.with);
      r.with = [];
      m.prio = Math.max(m.prio, r.prio);
    }
    s.story.moments = q.filter((x) => x === m || x.merge !== key);
  }
  return m;
}
function skipSlot(s: State, ctx: Ctx, k: SlotKey, d: number) {
  s.events.slots[k] = { skipped: true, d };
  ctx.emit({ type: "lane/skip", slot: k, day: d });
}
