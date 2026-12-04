// The forecast bar's projections (pure, for the UI): ripening days, ghosts, demand and the season.
import { T } from '../tuning.js';
import { monthOf, weekendMult, LAST_DAY, EVE } from '../calendar.js';
import { clamp } from '../util.js';
import type { State } from '../types.js';
import { G, P, SH, grows, specOf, yieldOf } from './ctx.js';
import { walkOctober } from './forecast.js';
import { compost, frozen, growthOn } from './growth.js';
import { planted, rowsOf } from './rows.js';

// ------------------------------------------------------------ the forecast bar and projections (pure, for the UI and bots)
// Expected growth on a future day: Hal's 3-day forecast, then climatology (the month's mean fog plus this year's bias) with
// the month's share of heat-wave days. Real weather never leaks: the bar only knows what Hal and the Almanac know.
// The year's mood is what Old Moss hinted in the Almanac (from year 3, right 70% of the time), never the truth.
export const mood = (s: State) => {
  const a = s.clock.year >= T.weather.archetypeFromYear ? T.weather.archetypes[s.weather.hint] : undefined;
  return { b: a?.b ?? 0, heatMul: a?.heatMul ?? 1 };
};
export const climF = (s: State, t: number) => clamp(T.weather.mu[monthOf(Math.min(t, LAST_DAY))] + mood(s).b, 0, 1);
export const climate = new WeakMap<object, number[]>();   // per-year table of expected growth by day (keyed by that year's weather array)
export function climateGrowth(s: State) {
  const cached = climate.get(s.weather.days);
  if (cached) return cached;
  const A = mood(s);
  const tab = Array.from({ length: LAST_DAY + 1 }, (_, t) => {
    const pHeat = Math.min(0.5, (T.weather.heatStart[monthOf(t)] ?? 0) * A.heatMul * 2.5);
    return (1 - pHeat) * growthOn(climF(s, t), false) + pHeat * G.heat;
  });
  climate.set(s.weather.days, tab);
  return tab;
}
export function expectedGrowth(s: State, t: number, tab = climateGrowth(s)) {
  if (t > s.clock.day && t <= s.clock.day + 3) { const fc = s.weather.forecast?.find((x) => x.day === t); if (fc) return growthOn(fc.f, fc.heat); }
  return tab[Math.min(t, LAST_DAY)] ?? 0;
}
// The days (from `from`, with progress p0 already done) on which progress first reaches each threshold. Today's own
// growth is still to come, so it counts. Projects past Oct 31 on October's climate (the bar clips it).
// [B] dry: the first `dry` of those days grow at the dry rate (a thirsty patch, if nobody waters it this week).
export function crossDays(s: State, from: number, p0: number, ths: number[], dry = 0) {
  const out: (number | null)[] = ths.map(() => null);
  let p = p0, k = 0;
  const order = ths.map((th, i): [number, number] => [th, i]).sort((a, b) => a[0] - b[0]), tab = climateGrowth(s);
  for (let t = from; t < LAST_DAY + 120 && k < order.length; t++) {
    p += expectedGrowth(s, t, tab) * (t - from < dry ? G.dryMul : 1);
    for (let o = order[k]; o && p >= o[0]; o = order[k]) { out[o[1]] = t; k++; }
  }
  return out;
}
export const whiskerFor = (rem: number) => (rem <= 0 ? 0 : P.ghostWhisker[0] * clamp(rem / P.ghostSettle, 0, 1) + P.ghostWhisker[1] * rem);

/** One cohort of a row's fruit on the projected timeline: prime from `ripe`, soft from `soft`, gone at `rot`. */
export interface TimelineCohort { v: string; n: number; ripe: number; soft: number; rot: number; tr?: boolean }
/** A row's projected fruit: its cohorts, when the middle cohort ripens, and the give-or-take around it. */
export interface Projection {
  v: string|null; cohorts: TimelineCohort[]; mid: number|null; whisker: number; ripeFrom: number; primeTo: number; late: boolean; day?: number;
}

// Timeline of a row's fruit: one entry per cohort, as day numbers.
export function cohortTimeline(v: string, n: number[], crossings: (number|null)[], offs: number[], mildew = false): TimelineCohort[] {
  const spec = specOf(v), L = (spec?.prime ?? 0) / (mildew ? P.aging.mildewLife : 1), S = spec?.soft ?? 0;
  return offs.map((_off, i) => {
    const c = crossings[i];
    const ripe = c == null ? 999 : c + 1;
    return { v, n: n[i] ?? 0, ripe, soft: ripe + Math.round(L), rot: ripe + Math.round(L) + S };
  });
}
export function expectedSet(s: State, v: string|null) {
  return Math.round(yieldOf(v) * (1 + P.bees.perHive * s.patch.hives * 0.6) * compost(s));
}
export function splitShares(n: number) { return P.cohorts.shares.map((k) => k * n); }

/** Projection for one planted (or scheduled) row: { cohorts, mid, whisker, late, ripeFrom, primeTo } in sim days. */
export function projectRow(s: State, r: number): Projection | null {
  const row = rowsOf(s)[r], d = s.clock.day;
  if (!row?.open) return null;
  const offs = P.cohorts.offsets;
  if (!planted(row)) {
    if (row.plan) return ghost(s, row.plan.variety, row.plan.day);
    if (!row.fruit.length) return null;
  }
  const v = row.variety, spec = specOf(v);
  if (!spec) return null;
  const cohorts: TimelineCohort[] = [];
  for (const c of row.fruit) {
    const cs = specOf(c.v), L = (cs?.prime ?? 0) / (row.mildew > 0 ? P.aging.mildewLife : 1), S = cs?.soft ?? 0;
    if (c.st === 'prime') { const soft = d + Math.max(1, Math.round(L - c.age)); cohorts.push({ v: c.v, n: c.n, ripe: c.rd ?? d, soft, rot: soft + S, tr: c.tr }); }
    else if (c.st === 'soft') { cohorts.push({ v: c.v, n: c.n, ripe: -1, soft: d - Math.round(c.sa), rot: d + Math.max(1, Math.round(S - c.sa)) }); }
  }
  const pending = row.fruit.flatMap((c) => (c.st === 'green' && c.off != null ? [{ off: c.off, n: c.n }] : []));
  let mid = row.midDay ?? null;
  if (planted(row) && row.stage !== 'done') {
    // [B] an honest projection: bugs or a dry spell before fruit set show on the crates (the set will follow the health)
    const nset = row.set ? null : splitShares(expectedSet(s, v) * (1 - SH.healthScale + SH.healthScale * row.health));
    const greens = row.set ? pending : offs.map((off, i) => ({ off, n: nset?.[i] ?? 0 }));
    // [B] a thirsty patch this morning: the projection says "if it stays dry this week" (the crates dip; watering refills them)
    const dryNow = grows(s) && !frozen(s) && s.patch.wet && s.patch.moisture < G.dryBelow ? SH.dryAhead : 0;
    const days = crossDays(s, d, row.progress, greens.map((c) => spec.dtm + c.off), dryNow);
    cohorts.push(...cohortTimeline(row.variety ?? '', greens.map((c) => c.n), days, greens.map((c) => c.off), row.mildew > 0));
    const i0 = greens.findIndex((c) => c.off === 0), d0 = days[i0];
    if (i0 >= 0 && d0 != null) mid = d0 + 1;
  }
  const rem = planted(row) ? Math.max(0, spec.dtm - row.progress) : 0;
  return finishProjection(cohorts, mid, whiskerFor(rem), v, planted(row) && row.ripeDay == null);
}
export function finishProjection(cohorts: TimelineCohort[], mid: number|null, whisker: number, v: string|null, canBeLate = true): Projection {
  const live = cohorts.filter((c) => c.n > 0);
  const ripeFrom = Math.min(...live.map((c) => c.ripe).filter((x) => x >= 0), 999);
  const primeTo = Math.max(...live.map((c) => c.soft), -1);
  return { v, cohorts: live, mid, whisker, ripeFrom, primeTo, late: canBeLate && (mid == null || mid > EVE) };
}
/** The ghost bar: variety v planted on day `day` (default today), from climatology. Whiskers +/-(3 + 0.06 x DTM). */
export function ghost(s: State, v: string, day = s.clock.day): Projection | null {
  const spec = specOf(v), offs = P.cohorts.offsets;
  if (!spec) return null;
  const n = splitShares(expectedSet(s, v));
  const days = crossDays(s, day, 0, offs.map((o) => spec.dtm + o));
  const cohorts = cohortTimeline(v, n, days, offs);
  const m = days[offs.indexOf(0)];
  const mid = m == null ? null : m + 1;
  return { ...finishProjection(cohorts, mid, P.ghostWhisker[0] + P.ghostWhisker[1] * spec.dtm, v), day };
}
/** Fruit of a projected timeline in each state on day t. @returns {{ g, p, s }} */
export function stateOn(proj: { cohorts: TimelineCohort[] } | null | undefined, t: number) {
  const o = { g: 0, p: 0, s: 0 };
  for (const c of proj?.cohorts ?? []) {
    if (t < c.ripe) o.g += c.n; else if (t < c.soft) o.p += c.n; else if (t < c.rot) o.s += c.n;
  }
  return o;
}

/**
 * Expected wants on day d (design §7 N_day x wants), the patch's own projection for the forecast bar and the Sep 15
 * offer. season.js owns the real crowd; it may export a better projectDemand and this one should then defer to it.
 * @returns {{ families, large, mini }}
 */
export function projectDemand(s: State, d: number) {
  const S = T.season, W = T.species.wants;
  const y = Math.min(s.clock.year, S.capYear), base = S.base * (1 + S.growth * (y - 1));
  const rep = S.rep[0] + S.rep[1] * (s.rep?.R ?? S.R.start);
  const fc = s.weather.forecast?.find((x) => x.day === d);
  const f = fc ? fc.f : climF(s, d);
  const wx = (S.wx.base - S.wx.fog * f) * (fc?.heat ? S.wx.heat : 1);
  const wk = weekendMult(d), buzz = 1 + (s.rep?.buzz || 0);
  const fam = (wk > 0 ? base * rep * wk : S.weekday * base * rep) * wx * (wk > 0 ? buzz : 1);
  const kid = 2 * W.kidMini * (s.clock.year >= W.weirdFromYear ? 1 - W.weird : 1);
  return { families: fam, large: fam * W.adultLarge * (1 + W.two), mini: fam * kid };
}

/**
 * Walk October with the projected supply (every row's timeline plus the barn) against projected demand, oldest
 * fruit first, and report how many wants each weekend would meet. `swap` replaces one row's projection (the ghost).
 * @returns {{ weekends: [{ i, met, large, mini }], largeMet, miniMet }}
 */
export function projectSeason(s: State, swap?: { row: number; proj: Projection } | null) {
  const W = walkOctober(s, swap ?? null);
  return {
    weekends: W.wk.map((w) => ({ i: w.i, past: w.past, met: w.needL + w.needM ? (w.gotL + w.gotM) / (w.needL + w.needM) : 0,
      large: w.needL ? w.gotL / w.needL : 0, mini: w.needM ? w.gotM / w.needM : 0 })),
    largeMet: W.needL ? W.gotL / W.needL : 0, miniMet: W.needM ? W.gotM / W.needM : 0,
  };
}
// The October walk shared by projectSeason (the forecast bar's weekends, the Sep 15 offer) and the crates (shelf): every
// row's projected fruit and the barn's against the projected wants (x kL big, x kM small), oldest fruit first. Per weekend:
// the wants and what was found for them, in fruit, and which rows found it (by: { [row]: n }, the barn is row -1); val: what
// the whole of October's found fruit sells for (the chips player's yardstick).
/** Optional per-weekend and per-size weights on the projected wants (the crates' demand). */
