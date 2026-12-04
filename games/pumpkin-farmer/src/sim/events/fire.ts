// Firing an event and running the director.
import { next } from '../rng.js';
import { own } from '../util.js';
import { LINES } from '../story.js';
import type { State, Ctx, DirectorEvent, FireData } from '../types.js';
import { getActive } from './active.js';
import { catalogue, passList, type Pass } from './catalogue.js';
import { E } from './ctx.js';
import { capped, cooledDown, pityOn, record, seenRecent, shareOk, spacingOk } from './gates.js';
import { fireDelight, runLane } from './lane.js';

// The UI toasts this: the entry's text(s), else its LINES.events line. An entry with quiet: true announces itself.
export function eventText(s: State, ev: DirectorEvent) {
  if (ev.quiet) return null;
  if (ev.text) return ev.text(s);
  const t = own(LINES.events, ev.id);
  return typeof t === 'string' ? t : null;
}

export function fire(s: State, ctx: Ctx, ev: DirectorEvent, data: FireData = {}) {
  record(s, ev);
  ev.fire?.(s, ctx, data);
  if (s.clock.speed > 4 && ev.cls !== 'minor') s.clock.speed = 1;   // Skip stops at a surprise (minors are ambient)
  const a = getActive(s, ev.id);
  ctx.emit({ type: 'event', id: ev.id, cls: ev.cls, urgent: !!ev.urgent, text: eventText(s, ev), x: a?.x, z: a?.z });
}

// Fire a catalogued event right now (chains, scripted teaching events). Respects caps and cooldowns, not spacing.
// (A delight fired this way skips the lane and the moments queue, but still puts up its ✦ pin.)
export function fireNow(s: State, ctx: Ctx, id: string, data: FireData = {}) {
  const ev = catalogue(ctx.modules).find((e) => e.id === id);
  if (!ev || capped(s, ev) || !cooledDown(s, ev)) return false;
  if (ev.cls === 'delight') fireDelight(s, ctx, ev, data);
  else fire(s, ctx, ev, data);
  return true;
}

// One director pass ('day' at each day start, 'tick' each weekend minute). At most one notable per pass.
export function runDirector(s: State, ctx: Ctx, per: Pass) {
  const rng = ctx.rng('events');
  let spaced = null, pity = null, notableFired = false;
  for (const ev of passList(ctx.modules, per)) {
    if ((ev.cooldownDays || ev.cooldownTicks) && !cooledDown(s, ev)) continue;
    if ((ev.capYear != null || ev.capSeason != null) && capped(s, ev)) continue;
    if (!ev.when?.(s, ctx)) continue;
    const notable = ev.cls === 'notable';
    if (notable && !ev.urgent) {
      if (notableFired) continue;
      if ((spaced ??= spacingOk(s, ctx)) === false || !shareOk(s, ev.id)) continue;
    }
    let p = ev.rate?.(s, ctx) ?? 0;
    if (!(p > 0)) continue;
    if (!ev.urgent) {
      if (notable && (pity ??= pityOn(s))) p *= E.pity.mul;
      p *= Math.pow(E.novelty, seenRecent(s, ev.id));
    }
    if (p < 1 && next(rng) >= p) continue;
    fire(s, ctx, ev);
    if (notable) { notableFired = true; spaced = false; }
  }
  if (per === 'day') runLane(s, ctx);
}
