// The crates: the shelf, its levels and the morning tally.
import { fill, own } from "../util.js";
import type { State, Ctx } from "../types.js";
import type { PatchRow, PatchShelfLast } from "../state.js";
import { D, P, SH, yieldOf } from "./ctx.js";
import { walkOctober } from "./forecast.js";
import { compost } from "./growth.js";
import { CRATE_STAGE, isPlanned, levelOf, y1 } from "./lessonState.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import type { Projection } from "./projection.js";
import { freshOctRow } from "./report.js";
import { planted, rowsOf } from "./rows.js";
import { rowTargets } from "./table.js";

// ------------------------------------------------------------ the crates
// The crates' wants: projectDemand calibrated against what October really sells (sold plus wants nobody met, tests/balance/
// shelf.test.js): x demandK by kind, and x demandW by weekend (year 1's first weekends are small and W3 big: the Cove learns
// about the farm through October; from year 2 the weekends lean less).
export const crateDemand = (s: State) => ({
  ...SH.demandK,
  w: s.clock.year === 1 ? SH.demandW.y1 : SH.demandW.later,
});
/**
 * October's crates, one per weekend: { id, i, needBig, needSmall, big, small, met, level (0 empty, 1 thin, 2 good, 3 full),
 * stage, causes, rows }. needBig / needSmall: the weekend's wants (calibrated, SH.demandK); big / small: the fruit the rows
 * and the barn will have ripe for it; rows: the rows that feed it, biggest first (-1 the barn). stage: planned | growing |
 * flowering | set | ripe | barn | empty, or past once the weekend is over (then the numbers are what really sold). causes:
 * what is costing it now [{ cause: bugs | mildew | dry | fog, row, n }]. swap: { row, proj } puts a ghost in a row (the
 * Table's live drag). Pure; D's Coming-up sheet and C's Crier line read it too.
 */
export interface CrateCause {
  cause: string;
  row: number;
  n: number;
}
export interface Crate {
  id: string;
  i: number;
  needBig: number;
  needSmall: number;
  big: number;
  small: number;
  met: number;
  level: number;
  stage: string;
  causes: CrateCause[];
  rows: number[];
}
export function shelf(
  s: State,
  swap: { row: number; proj: Projection | null } | null = null,
): Crate[] {
  const W = walkOctober(s, swap, crateDemand(s)),
    oct = s.patch.report?.oct,
    rows = rowsOf(s);
  return W.wk.map((w): Crate => {
    const id = `W${w.i + 1}`;
    if (w.past) {
      const o = oct?.[w.i] ?? freshOctRow(),
        needBig = o.big + o.missBig,
        needSmall = o.small + o.missSmall,
        need = needBig + needSmall;
      const met = need ? (o.big + o.small) / need : 0;
      return {
        id,
        i: w.i,
        needBig,
        needSmall,
        big: o.big,
        small: o.small,
        met,
        level: levelOf(met),
        stage: "past",
        causes: [],
        rows: [],
      };
    }
    const need = w.needL + w.needM,
      got = w.gotL + w.gotM,
      met = need ? got / need : 0;
    const feed = Object.entries(w.by)
      .flatMap(([r, n]): [number, number][] =>
        n > 0 && n >= SH.feedShare * got ? [[+r, n]] : [],
      )
      .sort((a, b) => b[1] - a[1])
      .map(([r]) => r);
    const first = feed[0],
      lead = first === undefined ? undefined : rows[first];
    return {
      id,
      i: w.i,
      needBig: w.needL,
      needSmall: w.needM,
      big: w.gotL,
      small: w.gotM,
      met,
      level: levelOf(met),
      stage:
        first === undefined
          ? "empty"
          : first < 0
            ? "barn"
            : lead && planted(lead)
              ? own(CRATE_STAGE, lead.stage) || "growing"
              : "planned",
      causes: standingCauses(rows, feed),
      rows: feed,
    };
  });
}
function standingCauses(rows: PatchRow[], feed: number[]): CrateCause[] {
  const out: CrateCause[] = [];
  for (const r of feed) {
    const row = rows[r];
    if (!row || !planted(row)) continue;
    if (row.bugs > 0) out.push({ cause: "bugs", row: r, n: row.bugs });
    if (row.mildew > 0) out.push({ cause: "mildew", row: r, n: row.mildew });
    if ((row.lost?.dry || 0) >= SH.slipDry)
      out.push({ cause: "dry", row: r, n: row.lost.dry });
    if ((row.lost?.fog || 0) >= 1)
      out.push({ cause: "fog", row: r, n: row.lost.fog });
  }
  return out;
}
// What moved a crate since a snapshot of the rows' lost days (at: [[dry, fog] by row]): bugs or mildew on a row that feeds it
// now, else the larger of the dry and fog days its rows lost since (dry needs a whole day: SH.slipDry), else the weather
// (Hal's forecast moved the projection: nothing to fix, nothing to say).
function causeOf(
  s: State,
  rowsFed: Iterable<number>,
  at: number[][] | undefined,
): { cause: string; row: number } {
  const rows = rowsOf(s);
  const feed = [...new Set(rowsFed)].flatMap((r) => {
    const row = rows[r];
    return r >= 0 && row && planted(row) ? [{ r, row }] : [];
  });
  // (a cluster that hasn't cost the row any health yet hasn't cost October anything either)
  const hurt = (r: number, row: PatchRow) =>
    (at?.[r]?.[2] ?? 1) - row.health >= SH.hurtMin;
  const bug = feed.find(({ r, row }) => row.bugs > 0 && hurt(r, row));
  if (bug) return { cause: "bugs", row: bug.r };
  const mil = feed.find(({ r, row }) => row.mildew > 0 && hurt(r, row));
  if (mil) return { cause: "mildew", row: mil.r };
  const most = (k: "dry" | "fog"): [number, number] => {
    const lost = feed.map(({ r, row }): [number, number] => [
      r,
      (row.lost?.[k] || 0) - (at?.[r]?.[k === "dry" ? 0 : 1] || 0),
    ]);
    return lost.sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  };
  const [rd, dd] = most("dry"),
    [rf, df] = most("fog");
  if (dd >= SH.slipDry && dd >= df) return { cause: "dry", row: rd };
  if (df > 0) return { cause: "fog", row: rf };
  return { cause: "weather", row: rd };
}
/** Ask Gran (behind Details): one line about the weakest crate and the chip she'd tap. Never plants. */
export function askGran(s: State): {
  line: string;
  variety: string | null;
  span: [number, number] | null;
} {
  const sh = shelf(s).filter((c) => c.stage !== "past");
  const weak = sh.slice().sort((a, b) => a.met - b.met || b.i - a.i)[0];
  if (!weak || weak.level >= 2)
    return { line: LINES.table.askNone, variety: null, span: null };
  const small = weak.needSmall - weak.small > weak.needBig - weak.big;
  return {
    line: fill(small ? LINES.table.askSmall : LINES.table.askBig, {
      n: weak.i + 1,
    }),
    variety: small ? "mini" : "classic",
    span: [weak.i, weak.i],
  };
}
const lostSnap = (s: State) =>
  rowsOf(s).map((row) => [row.lost?.dry || 0, row.lost?.fog || 0, row.health]);
// Slips are armed in year 1 by Hal's watering lesson: nothing slips before watering has been taught.
const armed = (s: State) => s.clock.year > 1 || !!s.unlocks.patchWater;

// One morning of the crates, from the first sowing to the end of September: crate changes (progress you can see), slips (a
// threat, only for something you can fix), Gran's tally (only when a level moved, always with a lever) and row milestones.
export function crateDay(s: State, ctx: Ctx) {
  const pa = s.patch,
    d = s.clock.day,
    sh = shelf(s),
    rows = rowsOf(s);
  const L = (pa.shelfLast ??= {
    lvl: sh.map((c) => c.level),
    stage: sh.map((c) => c.stage),
    hi: sh.map((c) => c.met),
    feed: sh.map((c) => c.rows),
    at: sh.map(() => lostSnap(s)),
    slip: sh.map(() => -99),
    tally: d + SH.tally.everyDays,
    tLvl: sh.map((c) => c.level),
    tAt: lostSnap(s),
    tWater: pa.watered,
    tSlip: false,
  });
  let slipped = false; // (one slip a morning: the most pressing weekend speaks for all)
  for (const c of sh.slice().sort((a, b) => a.met - b.met)) {
    const i = c.i;
    if (c.stage === "past") continue;
    const lvl = L.lvl[i] ?? c.level;
    // a crate's level as the farm reacts to it: up at a threshold, down only once it is clearly below (no flicker)
    const floor = SH.levels[lvl - 1];
    if (floor !== undefined && c.level < lvl && c.met > floor - SH.hyst)
      c.level = lvl;
    if (c.stage !== L.stage[i] || c.level !== lvl)
      ctx.emit({
        type: "patch/crate",
        i,
        stage: c.stage,
        level: c.level,
        was: lvl,
      });
    if (
      armed(s) &&
      !slipped &&
      c.level < lvl &&
      (L.hi[i] ?? c.met) - c.met >= SH.slipMin &&
      d - (L.slip[i] ?? -99) >= SH.slipEveryDays &&
      d - Math.max(...L.slip) >= SH.slipGapDays
    ) {
      const why = causeOf(s, [...(L.feed[i] ?? []), ...c.rows], L.at[i]),
        line = own(LINES.slip, why.cause);
      if (line !== undefined && SH.slipCauses.includes(why.cause)) {
        const r = why.row,
          k = Math.max(1, Math.round(rows[r]?.lost?.dry || 0));
        const text = fill(line, {
          n: i + 1,
          r: r + 1,
          d: k === 1 ? "a day" : `${k} days`,
        });
        ctx.alert("shelfSlip", {
          text,
          cls: "warn",
          w: i,
          cause: why.cause,
          row: r,
        });
        L.slip[i] = d;
        L.hi[i] = c.met;
        L.at[i] = lostSnap(s);
        L.feed[i] = c.rows;
        L.tSlip = true;
        slipped = true;
      }
    }
    if (c.met > (L.hi[i] ?? c.met)) {
      L.hi[i] = c.met;
      L.at[i] = lostSnap(s);
      L.feed[i] = c.rows;
    }
    L.lvl[i] = c.level;
    L.stage[i] = c.stage;
  }
  // Gran's tally: every second Sunday or so from the first sowing, only when a crate's level moved since the last one, with
  // the lever for it
  if (pa.firstPlant == null) {
    L.tally = d + SH.tally.everyDays;
    L.tLvl = sh.map((x) => x.level);
    L.tAt = lostSnap(s);
    return;
  }
  if (d >= L.tally && d <= D(SH.tally.until)) {
    L.tally = d + SH.tally.everyDays;
    const was = (c: Crate) => L.tLvl[c.i] ?? 0;
    const c = sh
      .filter((x) => x.stage !== "past" && x.level !== L.tLvl[x.i])
      .sort((a, b) => a.level - was(a) - (b.level - was(b)))[0];
    if (c) {
      const words = sh.map((x) => LINES.level[x.level] ?? "");
      const head = fill(LINES.tally.head, {
        l1: words[0],
        l2: words[1],
        l3: words[2],
        l4: words[3],
      });
      ctx.moment({
        id: `tally:${s.clock.year}:${d}`,
        kind: "tally",
        say: ["gran", [head, tallyLever(s, c, c.level < was(c), L)]],
      });
    }
    L.tLvl = sh.map((x) => x.level);
    L.tAt = lostSnap(s);
    L.tWater = pa.watered;
    L.tSlip = false;
  }
  milestones(s, ctx);
}
// The tally's second line: what moved the crate, and what you can do about it (rulings R9: always a lever).
function tallyLever(
  s: State,
  c: Crate,
  down: boolean,
  L: PatchShelfLast,
): string {
  const TL = LINES.tally,
    n = c.i + 1,
    rows = rowsOf(s);
  if (down) {
    const empty = rows.findIndex((row) => row.open && !isPlanned(row));
    const why = causeOf(s, [...(L.feed[c.i] ?? []), ...c.rows], L.tAt);
    if (why.cause === "weather" && empty >= 0 && s.clock.day <= D(P.window[1]))
      return fill(TL.late, { n, r: empty + 1 });
    return fill(own(TL, why.cause) ?? TL.fog, { n, r: why.row + 1 });
  }
  if (L.tSlip && s.patch.watered > L.tWater) return fill(TL.back, { n });
  for (const r of c.rows) {
    const row = rows[r];
    if (
      row &&
      row.set > 0 &&
      row.setDay != null &&
      s.clock.day - row.setDay < SH.tally.everyDays
    )
      return fill(TL.set, { n, r: r + 1, k: row.set });
  }
  return fill(TL.sun, { n });
}
// Row milestones (toasts, at most one a morning): in flower; fruit set, with the weekend it fills and the bees' share.
// Year 1 says them all; from year 2 only a set that came in thin.
function milestones(s: State, ctx: Ctx) {
  rowsOf(s).some((row, r) => {
    if (!planted(row)) return false;
    const told = row.told | 0,
      V = vname(row.variety);
    if (!(told & 1) && row.stage === "flowers") {
      row.told = told | 1;
      if (!y1(s)) return false;
      ctx.moment({
        id: `ms:${s.clock.year}:${r}:f`,
        kind: "toast",
        toast: {
          text: fill(LINES.milestone.flower, { r: r + 1 }),
          icon: "patch",
        },
      });
      return true;
    }
    if (!(told & 2) && row.set > 0) {
      row.told = told | 2;
      const base = yieldOf(row.variety) * compost(s),
        thin = row.set < 0.8 * base;
      if (!y1(s) && !thin) return false;
      const w = rowTargets(s, r),
        M = LINES.milestone,
        bees = Math.round(row.set - base * row.health);
      const text =
        thin && !y1(s)
          ? fill(M.thin, { r: r + 1, n: row.set, Variety: V })
          : fill(w.length ? M.set : M.setNone, {
              r: r + 1,
              n: row.set,
              Variety: V,
              w: (w[0] ?? 0) + 1,
            }) + (bees >= 1 ? fill(M.bees, { m: bees }) : "");
      ctx.moment({
        id: `ms:${s.clock.year}:${r}:s`,
        kind: "toast",
        toast: { text, icon: "pumpkin", cls: "good" },
      });
      return true;
    }
    return false;
  });
}
