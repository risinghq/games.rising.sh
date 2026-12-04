// The delight lane: running it, queueing and firing a delight, the pin.
import { own } from '../util.js';
import type { State, Ctx, DirectorEvent, FireData, DelightShown } from '../types.js';
import type { SlotKey } from '../state.js';
import { eventText } from './fire.js';
import { record, seenRecent } from './gates.js';
import { L, chainGapOk, crowdOk, delightOf, eligible, laneGap, laneList, laneOk, lastSurprise, roll, slotKey, slotPass, slotSoon } from './laneGates.js';

// One lane pass a growing morning, after the notables (game.beginDay: then the moments queue shows what it queued).
export function runLane(s: State, ctx: Ctx) {
  if (s.clock.phase !== 'grow') return;
  if (s.clock.year === 1 && slotPass(s, ctx)) return;
  if (slotSoon(s) || !laneOk(s, ctx, false, true)) return;
  if (s.clock.year > 1 && s.clock.clock1x < L.first1x) return;      // years 2+: the spring's first visitor waits a little
  const since = s.clock.clock1x - lastSurprise(s), gapOk = since >= laneGap(s) - 1e-9;
  const pity = since > (s.clock.year === 1 ? L.pity1x.y1 : L.pity1x.later);
  if (!crowdOk(s)) return;
  const ready: DirectorEvent[] = [];
  for (const ev of laneList(ctx.modules)) {
    if (!(gapOk || ev.own || (ev.chain && chainGapOk(s, ev))) || !eligible(s, ctx, ev)) continue;
    let p = ev.rate?.(s, ctx) ?? 0;
    if (!(p > 0)) continue;
    if (pity) p *= L.pityMul;
    p *= Math.pow(own(L.regulars, ev.id) ?? L.novelty, seenRecent(s, ev.id));
    if (p < 1 && roll(s, ev.id) >= p) continue;
    ready.push(ev);
  }
  const pick = ready[Math.floor(roll(s, 'pick') * ready.length)];
  if (pick) queueDelight(s, ctx, pick, {});
}

// A delight goes through the moments queue (rulings R2) at the highest prio: the window is open, so it shows this morning.
export function queueDelight(s: State, ctx: Ctx, ev: DirectorEvent, { slot = null, fallback = false }: { slot?: SlotKey | null; fallback?: boolean }) {
  // (a fallback carries its cause only if its own cause() holds today: each cause() checks its weather or farm state)
  const cause = ev.cause?.(s) ?? null;
  const m = ctx.moment({ id: `delight:${ev.id}`, kind: 'delight', handler: 'delight', maxWaitDays: 0, stop: true,
    merge: slot ? slotKey(slot) : null, data: { id: ev.id, slot, fallback, cause } });
  if (m && slot) {
    s.events.slots[slot] = { pending: s.clock.day };
    // its riders queued on an earlier day of the window join its beat (moments merge only within a day)
    const q = s.story.moments, key = slotKey(slot);
    for (const r of q.filter((x) => x !== m && x.merge === key)) { m.with.push(r, ...r.with); r.with = []; m.prio = Math.max(m.prio, r.prio); }
    s.story.moments = q.filter((x) => x === m || x.merge !== key);
  }
  return m;
}
// The delight arrives: logged (cadence, novelty, the share cap, the year's caused share), its owner sets the scene (a visitor
// walks on), and its ✦ pin goes up for T.lane.pinLife1x of 1x clock. Skip stops on the out-event (pin: true).
export function fireDelight(s: State, ctx: Ctx, ev: DirectorEvent, data: FireData = {}) {
  const E2 = s.events, now = s.clock.clock1x;
  record(s, ev);
  E2.lastDelight1x = now;
  const cause = data.cause !== undefined ? data.cause : ev.cause?.(s) ?? null;
  E2.delights.push({ id: ev.id, d: s.clock.day, t: now, cause, slot: data.slot ?? null, fallback: !!data.fallback });
  if (data.slot) E2.slots[data.slot] = { id: ev.id, d: s.clock.day, fallback: !!data.fallback };
  const r: DelightShown = ev.fire?.(s, ctx, data) ?? {};
  const at = r.at || null;
  if (r.pin !== false && at && s.mischief) s.mischief.pin = { id: ev.id, x: at.x, y: at.y ?? 0.6, z: at.z, label: r.label || '', until1x: now + L.pinLife1x };
  if (s.clock.speed > 4) s.clock.speed = 1;                          // Skip stops at a surprise
  ctx.emit({ type: 'event', id: ev.id, cls: 'delight', pin: r.pin !== false || !!r.taskPin, text: eventText(s, ev), x: at?.x, z: at?.z, cause, slot: data.slot ?? null, fallback: !!data.fallback });
}
// The ✦ pin's life ran out untapped: its "left alone" outcome (always fine).
export function pinExpiry(s: State, ctx: Ctx) {
  const pin = s.mischief?.pin;
  if (!pin || s.clock.clock1x < pin.until1x - 1e-9) return;
  s.mischief.pin = null;
  delightOf(ctx, pin.id)?.leftAlone?.(s, ctx, pin);
}
export const laneInit = (s: State) => Object.assign(s.events, { lastDelight1x: -1e9, delights: [], slots: {} });
