// Planting (design §4) and Gran's plan.
import { spend } from "../economy.js";
import type { State, Ctx } from "../types.js";
import { D, P, VARIETIES, specOf } from "./ctx.js";
import { ghost } from "./projection.js";
import { repOf } from "./report.js";
import { freshRow, planted, refresh, rowsOf } from "./rows.js";

// ------------------------------------------------------------ planting (§4)
export function plantNow(s: State, ctx: Ctx, r: number, v: string) {
  const row = rowsOf(s)[r],
    spec = specOf(v);
  if (!row || !spec || !spend(s, ctx, spec.seed, "seed")) return false;
  const keep = { rot: row.rot };
  // [B] "won't make it" (the red stake) only when it really won't: after the window a Mini can still be ripe for W3-4, and
  // the Table (or Gran's empty-row bubble) just said so
  const late = s.clock.day > D(P.window[1]) && !!ghost(s, v, s.clock.day)?.late;
  Object.assign(row, freshRow(true), keep, {
    variety: v,
    plantedDay: s.clock.day,
    stage: "seeded",
    late,
  });
  if (!s.patch.wet) {
    s.patch.wet = true;
    s.patch.moisture = P.moisture.start;
  }
  s.patch.report.rows[r] = null;
  repOf(s, row);
  s.patch.firstPlant ??= s.clock.day;
  refresh(s, row);
  ctx.emit({ type: "patch/planted", row: r, variety: v, scheduled: false });
  ctx.emit({ type: "sound", name: "plink" });
  return true;
}
export const unlocked = (s: State, v: string | undefined) =>
  (specOf(v)?.unlock ?? Infinity) <= s.clock.year;
export const unlockedVarieties = (s: State) =>
  VARIETIES.filter((v) => unlocked(s, v));

// Gran's plan (Y1 "Plan it like Gran", "Gran's usual" from Y2): Classic waves Jun 12 / Jul 3 / Jul 10 + Mini Jul 10,
// ignoring fads. Fills open rows that have nothing planted or planned; a date already past becomes today.
export function gransPlan(s: State) {
  const out: { row: number; variety: string; day: number }[] = [];
  const entries: [string, string, number][] = [
    ...P.gransPlan.map(([v, date], i): [string, string, number] => [
      v,
      date,
      P.gransRows[i] ?? 0,
    ]),
    ...P.gransExtra.map(([v, date], i): [string, string, number] => [
      v,
      date,
      P.openY1 + i,
    ]),
  ];
  for (const [v, date, r] of entries) {
    const row = rowsOf(s)[r];
    if (!row?.open || planted(row) || row.plan) continue;
    out.push({ row: r, variety: v, day: Math.max(s.clock.day, D(date)) });
  }
  return out;
}
