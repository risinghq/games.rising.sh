// The ledger's row report cards (design §9).
import { label, weekends, weekendIndex, LAST_DAY, EVE } from "../calendar.js";
import { clamp, fill, entries } from "../util.js";
import type { State } from "../types.js";
import type { PatchReportOct, PatchRow } from "../state.js";
import { D, OCT1, P, specOf } from "./ctx.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { rowsOf } from "./rows.js";

// ------------------------------------------------------------ the ledger's row report cards (§9)
export function newReport(y: number) {
  return {
    y,
    rows: Array.from({ length: P.rows }, () => null),
    unmet: {},
    barn: { cut: 0, out: 0, soft: 0, rotten: 0 },
    trucked: { lots: 0, n: 0 },
    oct: freshOct(),
    wkd: freshOctRow(),
  };
}
// [B] what October really sold, weekend by weekend: [{ big, small, missBig, missSmall, soft }] (the crates after their
// weekend, last October's line in years 2+, the crates' honesty tests). A sale or a want nobody met counts on its own day (a
// weekday's in wkd); fruit going soft counts against the weekend it was waiting for.
export const freshOctRow = () => ({
  big: 0,
  small: 0,
  missBig: 0,
  missSmall: 0,
  soft: 0,
});
const freshOct = () => weekends().map(freshOctRow);
export function octOf(
  s: State,
  d: number,
  fn: (o: PatchReportOct) => void,
  sale = false,
) {
  const rep = s.patch.report;
  rep.oct ??= freshOct();
  const i = sale ? weekendIndex(d) : weekends().findIndex((w) => d <= w.sun);
  const o = i >= 0 ? rep.oct[i] : undefined;
  if (o) fn(o);
  else if (sale)
    fn(
      (rep.wkd ??= freshOct()[0] ?? {
        big: 0,
        small: 0,
        missBig: 0,
        missSmall: 0,
        soft: 0,
      }),
    );
}
// [B] which weekend a row's fruit sold on, wherever it sold from (barn fruit and restocked fruit remember their row, o):
// report.rows[r].wk = [W1, W2, W3, W4, a weekday] (the honesty test: a row's label is the weekends it really sells on)
export function soldFrom(s: State, r: number | undefined, n: number) {
  const row = r === undefined ? undefined : rowsOf(s)[r];
  if (s.clock.phase !== "october" || !row || !(n > 0)) return;
  const R = repOf(s, row),
    wi = weekendIndex(s.clock.day);
  if (R) {
    const wk = (R.wk ??= [0, 0, 0, 0, 0]),
      i = wi >= 0 ? wi : 4;
    wk[i] = (wk[i] ?? 0) + n;
  }
}
export function octSale(s: State, v: string | null, n: number) {
  if (s.clock.phase === "october" && n > 0)
    octOf(
      s,
      s.clock.day,
      (o) => {
        o[specOf(v)?.large === false ? "small" : "big"] += n;
      },
      true,
    );
}
export function repOf(s: State, row: PatchRow) {
  const r = rowsOf(s).indexOf(row);
  if (r < 0 || row.variety === null) return null;
  const rep = s.patch.report;
  return (rep.rows[r] ||= {
    variety: row.variety,
    plantedDay: row.plantedDay,
    ripeDay: null,
    set: 0,
    beeFrac: 0,
    sold: 0,
    soldSoft: 0,
    soft: 0,
    softDaySum: 0,
    rotten: 0,
    green: 0,
    cut: 0,
    restocked: 0,
    truckedSold: 0,
    clusters: 0,
    mildew: 0,
    soldOutDay: null,
    lost: { bugs: 0, dry: 0, mildew: 0, goat: 0 },
  });
}
const whenLabel = (d: number) => {
  if (d < OCT1) return "before October";
  const w = weekends().find((x) => d <= x.sun);
  return w
    ? d >= w.sat
      ? `W${w.i + 1} ${d === w.sat ? "Saturday" : "Sunday"}`
      : `before W${w.i + 1}`
    : "after W4";
};
/** Row report cards for the winter ledger: [{ row, variety, text, ...numbers }]. Pure; reads s.patch.report. */
export function reportCards(s: State) {
  const rep = s.patch.report,
    L = LINES.report,
    told = new Set<string>(); // "Folks wanted N more" once per variety
  return rep.rows.map((R, r) => {
    if (!R || !R.variety || R.plantedDay == null)
      return { row: r, text: fill(L.rested, { row: r + 1 }) };
    const V = vname(R.variety);
    let text = fill(L.head, {
      row: r + 1,
      Variety: V,
      planted: label(R.plantedDay),
    });
    if (R.ripeDay != null)
      text += fill(L.ripe, { ripe: label(Math.min(R.ripeDay, LAST_DAY)) });
    const sold = R.sold + R.soldSoft;
    if (R.set && (R.cut || R.restocked)) {
      text +=
        fill(L.grew, { set: R.set, sold }) +
        (R.restocked ? L.restockedIn : L.cutTo);
    } else if (R.set) text += fill(L.sold, { sold, set: R.set });
    text += ". ";
    const wasted = R.soft - R.soldSoft,
      notes: string[] = [];
    if (R.set && wasted >= Math.max(8, 0.2 * R.set)) {
      // the fruit was prime around (soft day - L/2); move that onto the weekend it went soft before
      const md = Math.round(R.softDaySum / Math.max(1, R.soft)),
        centre = md - (specOf(R.variety)?.prime ?? 0) / 2;
      const target = weekends().find((w) => w.sun >= md)?.sat ?? EVE;
      const days = clamp(Math.round((target + 1 - centre) / 5) * 5, 5, 30);
      notes.push(fill(L.soft, { soft: wasted, when: whenLabel(md), days }));
    }
    if (R.green >= Math.max(8, 0.2 * R.set))
      notes.push(fill(L.green, { green: R.green, by: label(D("Jul 1")) }));
    const unmet = rep.unmet[R.variety] || 0;
    if (R.soldOutDay != null && unmet >= 5 && !told.has(R.variety)) {
      told.add(R.variety);
      notes.push(fill(L.soldOut, { when: whenLabel(R.soldOutDay), unmet }));
    }
    const lost = entries(R.lost).sort((a, b) => b[1] - a[1])[0];
    if (lost && lost[1] >= 6)
      notes.push(fill(L[lost[0]], { lost: Math.round(lost[1]) }));
    if (!notes.length) notes.push(L.good);
    return {
      row: r,
      ...R,
      wasted,
      unmet,
      text: text + notes.slice(0, 2).join(" "),
    };
  });
}
