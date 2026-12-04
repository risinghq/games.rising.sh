// The plan is made, Gran's prompt in years 2+, and the planting year's mornings.
import { T } from '../tuning.js';
import { label } from '../calendar.js';
import { fill } from '../util.js';
import type { State, Ctx } from '../types.js';
import type { PatchReportOct } from '../state.js';
import { ACTIONS } from './actions.js';
import { rowCentre } from './beats.js';
import { crateDay, shelf } from './crates.js';
import { D, JUN1, P, SH, TB, specOf } from './ctx.js';
import { allPlanned, bState, isPlanned, y1 } from './lessonState.js';
import { LINES, vname } from './lines.js';
import { gransPlan } from './planting.js';
import { rowsOf } from './rows.js';
import { ghostTargets, spanText } from './table.js';

// ------------------------------------------------------------ the plan is made (patch/plant, patch/gran)
// Gran hands over the chalk once rows 1 and 2 are planned; the goal ends when every open row has a plan, with the planned
// First (Gran's line when every crate is good) or, in year 1, her nag about the barest crate.
export function planned(s: State, ctx: Ctx, mine: boolean) {
  const b = bState(s), g = s.story.goal;
  if (y1(s) && !b.handover && isPlanned(rowsOf(s)[0]) && isPlanned(rowsOf(s)[1])) {
    b.handover = true;
    if (g?.id === 'plan' && !allPlanned(s)) ctx.goal('plan', LINES.goalCrates, g.target, { quiet: true, until: g.until, lapse: false });
  }
  if (!allPlanned(s) || b.planned) return;
  b.planned = true;                                       // (once a year: unplanning a row and planting it again is no news)
  ctx.goalDone('plan'); ctx.goalDone('plan2');
  const sh = shelf(s).filter((c) => c.stage !== 'past'), good = sh.every((c) => c.level >= 2);
  ctx.mod('firsts')?.mark?.(s, ctx, 'planned', { mine, good });
  const bare = sh.slice().sort((a, c) => a.met - c.met)[0];
  if (y1(s) && !good && bare && bare.level <= 1) ctx.moment({ id: `bare:${s.clock.year}`, kind: 'tally', mine, say: ['gran', fill(LINES.table.bare, { n: bare.i + 1 })] });
}

// ------------------------------------------------------------ years 2+: Gran's prompt (rulings R13), her usual on Jun 1
/** Gran's line about last October: the weekend that ran out (the most unmet wants) and the one fruit went soft before. */
export function lastOctLine(s: State) {
  const o = s.patch.lastReport?.oct, L = LINES.letter;
  if (!o) return L.fine;
  const top = (f: (x: PatchReportOct) => number) => o.map((x, i): [number, number] => [i, f(x)]).sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  const miss = top((x) => x.missBig + x.missSmall), soft = top((x) => x.soft), worst = o[miss[0]];
  const ran = miss[1] >= TB.y2Short, went = soft[1] >= TB.y2Soft, kind = worst && worst.missBig >= worst.missSmall ? L.big : L.small;
  if (ran && went) return fill(L.both, { n: miss[0] + 1, kind, k: soft[1], m: soft[0] + 1 });
  if (ran) return fill(L.ranOut, { n: miss[0] + 1, kind });
  if (went) return fill(L.soft, { k: soft[1], n: soft[0] + 1 });
  return L.fine;
}
export function plantGrans(s: State, ctx: Ctx) {
  for (const p of gransPlan(s)) ACTIONS['patch/plant'](s, { type: 'patch/plant', ...p, early: true, gran: true }, ctx);
}
// The last sowing day in year 1: an open row with nothing in it gets one question (rulings R14). Doing nothing leaves it empty.
// A beat (patch.safety), so the quiet-day hurry and the moments see it coming and it keeps clear of the lessons.
export const emptyRow = (s: State) => rowsOf(s).findIndex((row) => row.open && !isPlanned(row));
export function safetyNet(s: State, ctx: Ctx) {
  const b = bState(s), rows = rowsOf(s), r = emptyRow(s);
  if (r < 0) return;
  b.safety = true;
  const v = rows.some((row) => isPlanned(row) && (row.plan?.variety ?? row.variety) === 'mini') ? 'classic' : 'mini', L = LINES.safety;
  const vars = { r: r + 1, Variety: vname(v), seed: specOf(v)?.seed ?? 0, targets: spanText(ghostTargets(s, v, s.clock.day)) || 'late October' };
  ctx.emit({ type: 'patch/focus', ...rowCentre(r), zoom: T.ui.zoom.patch });   // (the bubble's tail points at a row you can see)
  ctx.card({ kind: 'emptyRow', data: { speaker: 'gran', title: fill(L.title, vars), text: fill(L.text, vars), row: r, variety: v, at: { ...rowCentre(r), y: 0.5 },
    choices: [{ id: 'plant', label: fill(L.yes, vars), sub: fill(L.yesSub, vars) }, { id: 'leave', label: L.no, sub: L.noSub }], defaultChoice: 'leave' } });
}

// ------------------------------------------------------------ the planting year's mornings (patch dayStart, growing months)
export function planMorning(s: State, ctx: Ctx) {
  const b = bState(s), d = s.clock.day, g = s.story.goal, rows = rowsOf(s);
  // year 1, Jun 1: the window opens (a low-salience toast naming the next sowing day)
  if (y1(s) && s.unlocks.patch && !b.window && d >= JUN1 && d <= JUN1 + 2) {
    b.window = true;
    const next = rows.flatMap((row, r): [number, number][] => (row.plan ? [[r, row.plan.day]] : [])).sort((a, c) => a[1] - c[1])[0];
    // (a toast waits for 12 s clear of the last lesson: the default 3 days lost it whenever a lesson spoke on Jun 1-2. It is
    // news until the first row goes in, or for windowWaitDays if nothing is planned.)
    ctx.moment({ id: 'window', kind: 'toast', maxWaitDays: next ? Math.max(1, next[1] - d - 1) : SH.windowWaitDays,
      toast: { text: next ? fill(LINES.window, { r: next[0] + 1, date: label(next[1]) }) : LINES.windowNone, icon: 'calendar' } });
  }
  // year 1, nothing planned and another lesson's goal came and went: the planting goal comes back (quietly) until Jul 10
  if (y1(s) && s.unlocks.patch && !g && d > JUN1 && d < D(P.window[1]) && !rows.some(isPlanned)) {
    ctx.goal('plan', d >= D(P.plantNudge) ? LINES.goalPlanLate : LINES.goalPlan, { kind: 'station', id: 'patch' }, { quiet: true, until: D(P.window[1]), lapse: false });
  }
  // three weeks into the window with nothing planned, the goal says what's at stake (re-aimed, no chime). (The goal as it
  // stands now: the line above may have just brought it back, so `g` can be null here.)
  const pg = s.story.goal;
  if (pg?.id === 'plan' && d >= D(P.plantNudge) && !rows.some(isPlanned) && pg.text !== LINES.goalPlanLate) ctx.goal('plan', LINES.goalPlanLate, pg.target, { quiet: true, until: pg.until, lapse: false });
  // year 1, the day after the window shut with no row ever planted: Gran says so (the goal let go quietly on its last day)
  if (y1(s) && s.unlocks.patch && !b.lapse && d > D(P.window[1]) && !rows.some(isPlanned)) { b.lapse = true; ctx.moment({ id: 'plan:lapse', kind: 'tally', say: LINES.lapsePlan }); }
  // years 2+: nothing planned by Jun 1, so Gran's usual fills the empty rows (rulings R13)
  if (s.clock.year > 1 && !b.lapse && d >= D(TB.y2Until) && s.story.beats['patch.seedLetter'] !== undefined && !allPlanned(s)) {
    b.lapse = true;
    plantGrans(s, ctx);
    ctx.goalLapse('plan2', false);
    ctx.moment({ id: `plan2:lapse:${s.clock.year}`, kind: 'tally', say: ['gran', LINES.letter.lapse] });
  }
  // the crates watch from the first plan (so the first sowing is a crate's first change: planned -> growing)
  if (s.patch.firstPlant != null || rows.some(isPlanned)) crateDay(s, ctx);
}
