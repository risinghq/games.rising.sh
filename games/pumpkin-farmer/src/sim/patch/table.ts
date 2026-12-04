// The Table: from weekends to a sowing day.
import { weekends } from '../calendar.js';
import { fill } from '../util.js';
import type { State } from '../types.js';
import { shelf } from './crates.js';
import { D, P, TB } from './ctx.js';
import { compost } from './growth.js';
import { allPlanned, isPlanned, y1 } from './lessonState.js';
import { LINES } from './lines.js';
import { expectedSet, ghost, projectRow, stateOn, type Projection } from './projection.js';
import { rowsOf } from './rows.js';

// ------------------------------------------------------------ the Table: from weekends to a sowing day
/** The sowing days the Table offers: from the window's first day still open to its last (just today, once it has shut). */
export function tableWindow(s: State): [number, number] {
  const lo = Math.max(s.clock.day, D(P.window[0]));
  return [lo, Math.max(lo, D(P.window[1]))];
}
/** Every span the Table offers: one weekend, or two next to each other ([[0,0], [0,1], [1,1], ...]). */
export const SPANS = weekends().flatMap((_w, i, all): [number, number][] => (i + 1 < all.length ? [[i, i], [i, i + 1]] : [[i, i]]));
// Variety v sown on each day of the window: its ghost's prime fruit on each weekend (Saturday and Sunday averaged) and its
// median ripe day. Cached per morning: the ghost reads Hal's 3-day forecast, the hives and the compost.
export interface DayRow { d: number; mid: number | null; late: boolean; wk: number[] }
export const dayTables = new WeakMap<object, Map<string, DayRow[]>>();
export function dayTable(s: State, v: string): DayRow[] {
  let byYear = dayTables.get(s.weather.days);
  if (!byYear) dayTables.set(s.weather.days, (byYear = new Map()));
  const key = `${s.clock.year}|${s.clock.day}|${v}|${s.patch.hives}|${compost(s)}`;
  let tab = byYear.get(key);
  if (!tab) {
    const [lo, hi] = tableWindow(s), W = weekends(), made: DayRow[] = [];
    for (let d = lo; d <= hi; d++) {
      const g = ghost(s, v, d);
      if (g) made.push({ d, mid: g.mid, late: g.late, wk: W.map((w) => (stateOn(g, w.sat).p + stateOn(g, w.sun).p) / 2) });
    }
    if (byYear.size > 48) byYear.clear();
    byYear.set(key, (tab = made));
  }
  return tab;
}
/**
 * The best sowing day for variety v to be ripe for weekends span[0]..span[1]: the most prime fruit on the worst of them, the
 * middle of a plateau, within tableWindow (the weekends are magnets: the Table snaps to this day on release).
 */
export function targetDay(s: State, v: string, span: readonly [number, number]): number {
  const tab = dayTable(s, v), [i, j] = span, tol = TB.plateau;
  let best = -Infinity, a = 0, b = 0;
  for (const [k, x] of tab.entries()) {
    let sc = Infinity;
    for (let w = i; w <= j; w++) sc = Math.min(sc, x.wk[w] ?? 0);
    if (sc > best + tol) { best = sc; a = b = k; } else if (sc >= best - tol && b === k - 1) b = k;
  }
  return tab[Math.floor((a + b) / 2)]?.d ?? s.clock.day;
}
/** Can v still be ripe for weekend i? null if so, else 'too late' or 'too early' (the Table greys the chip). */
export function reachOf(s: State, v: string, i: number) {
  const tab = dayTable(s, v), min = Math.max(TB.labelMin, TB.labelShare * expectedSet(s, v));
  if (tab.some((x) => (x.wk[i] ?? 0) >= min)) return null;
  return (tab[0]?.mid ?? 999) > (weekends()[i]?.sun ?? 0) ? 'too late' : 'too early';
}
/** The sowing day whose ghost's middle sits nearest `day` (dragging the ripe window: the day follows the finger). */
export function dayForRipe(s: State, v: string, day: number) {
  let best: number | null = null, bd = Infinity;
  for (const x of dayTable(s, v)) if (x.mid != null && Math.abs(x.mid - day) < bd) { bd = Math.abs(x.mid - day); best = x.d; }
  return best ?? tableWindow(s)[0];
}
// A projection's weekends: where its prime fruit on the Saturday is at least max(labelMin, labelShare x its set). It reads
// only the row's own projection, so a row's label is the same alone as inside a full plan (the old "covers" bug, pinned).
export function targetsOf(proj: Projection | null): number[] {
  if (!proj || !proj.cohorts.length) return [];
  const set = proj.cohorts.reduce((a, c) => a + c.n, 0), min = Math.max(TB.labelMin, TB.labelShare * set);
  return weekends().filter((w) => stateOn(proj, w.sat).p >= min).map((w) => w.i);
}
/** The weekends a row is ripe for (planted or planned): [0..3]. The stake flag, the row tab and the sowing toast say it. */
export const rowTargets = (s: State, r: number) => targetsOf(projectRow(s, r));
/** The weekends variety v sown on `day` would be ripe for. */
export const ghostTargets = (s: State, v: string, day?: number) => targetsOf(ghost(s, v, day));
/**
 * What a drag on the Table aims at: of the one- and two-weekend spans (SPANS) inside the window's weekends, the one with the
 * most prime fruit on its Saturdays (a pair when two weekends qualify). A Classic's window can touch three weekends; the
 * magnet then pulls it onto the best two, never onto a thin three-way spread. @returns {number[]|null} [first, last]
 */
export function dragSpan(s: State, v: string, day?: number): [number, number] | null {
  const g = ghost(s, v, day), ts = targetsOf(g);
  if (!g || !ts.length) return null;
  const on = (i: number) => stateOn(g, weekends()[i]?.sat ?? 0).p;
  let best: [number, number] | null = null, bv = -1;
  for (const sp of SPANS) {
    if (!ts.includes(sp[0]) || !ts.includes(sp[1])) continue;
    const val = on(sp[0]) + (sp[1] !== sp[0] ? on(sp[1]) : 0);
    if (val > bv) { bv = val; best = sp; }
  }
  return best ? [best[0], best[1]] : null;
}
/** "W1", "W2–3", "W1, W3", or '' for none. */
export function spanText(ts: readonly number[]) {
  const a = [...ts].sort((x, y) => x - y), first = a[0], last = a.at(-1);
  if (first === undefined || last === undefined) return '';
  if (a.every((x, k) => !k || x === (a[k - 1] ?? NaN) + 1)) return a.length === 1 ? `W${first + 1}` : `W${first + 1}–${last + 1}`;
  return a.map((x) => `W${x + 1}`).join(', ');
}
/** The variety the Table starts a row on: Gran's lesson rows in year 1, a Mini for row 2, Classics elsewhere. */
export function tableDefault(s: State, r: number) {
  const ls = y1(s) && TB.lesson[r];
  if (ls) return ls[0];
  return r === 1 ? 'mini' : 'classic';
}
/**
 * Gran's lesson on the Table (year 1): 'row1' (row 1, Classics, W1 pulses), 'row2' (row 2, Minis, no pulse), 'handover'
 * (rows 3 and 4 are yours) or null. She teaches by watching, never by planting.
 */
export function lessonStep(s: State) {
  if (!y1(s) || !s.unlocks.patch) return null;
  const rows = rowsOf(s);
  if (!isPlanned(rows[0])) return 'row1';
  if (!isPlanned(rows[1])) return 'row2';
  return allPlanned(s) ? null : 'handover';
}
/** Ask Gran (behind Details): one line about the weakest crate and the chip she'd tap. Never plants. */
export function askGran(s: State): { line: string; variety: string | null; span: [number, number] | null } {
  const sh = shelf(s).filter((c) => c.stage !== 'past');
  const weak = sh.slice().sort((a, b) => a.met - b.met || b.i - a.i)[0];
  if (!weak || weak.level >= 2) return { line: LINES.table.askNone, variety: null, span: null };
  const small = weak.needSmall - weak.small > weak.needBig - weak.big;
  return { line: fill(small ? LINES.table.askSmall : LINES.table.askBig, { n: weak.i + 1 }), variety: small ? 'mini' : 'classic', span: [weak.i, weak.i] };
}
/** A plan's gestures on the Table (a DOM-free model, rulings R3): the variety if it isn't the row's default, one drag, Plant. */
export const gesturesFor = (s: State, r: number, v: string | null | undefined) => (v === tableDefault(s, r) ? 0 : 1) + 2;
