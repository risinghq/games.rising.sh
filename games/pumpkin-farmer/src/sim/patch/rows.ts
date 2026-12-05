// A row: fresh state, who owns it, what stage it is in.
import type { State } from "../types.js";
import type { PatchRow } from "../state.js";
import { P, specOf } from "./ctx.js";

// ------------------------------------------------------------ rows
export function freshRow(open: boolean) {
  return {
    open,
    variety: null,
    plantedDay: null,
    progress: 0,
    stage: open ? "tilled" : "bramble",
    stock: { green: 0, prime: 0, soft: 0, rotten: 0 },
    health: P.health.start,
    bugs: 0,
    mildew: 0,
    shiny: null,
    late: false,
    plan: null,
    set: 0,
    beeFrac: 0,
    by: {},
    fruit: [],
    rot: [],
    beeDays: 0,
    beeGood: 0,
    sprayed: false,
    sprayUntil: -1,
    milkUntil: -1,
    drop: 0,
    ripeDay: null,
    midDay: null,
    // [B] growth days lost to a dry patch and to Marlene's pea soup (the slips and the tally say them), the row's milestones
    // said this year, and a slow start (the June fog job); [A] reads shieldUntil (the possum's joeys)
    lost: { dry: 0, fog: 0 },
    told: 0,
    slow: 0,
    shieldUntil: 0,
  };
}
const ROW_ITEMS = ["row5", "row6", "row7"] as const;
export const ownsRow = (s: State, r: number) => {
  const item = ROW_ITEMS[r - P.openY1];
  return r < P.openY1 || (item !== undefined && !!s.owned[item]);
};
export const planted = (
  row: PatchRow,
): row is PatchRow & { plantedDay: number } =>
  row.open && row.plantedDay != null;
export const growing = (row: PatchRow) =>
  planted(row) && row.stage !== "done" && row.stage !== "ripe";
export const rowsOf = (s: State) => s.patch.rows;
export const plantedRows = (s: State) =>
  rowsOf(s).filter((row) => planted(row) && row.stage !== "done").length;
export const displayVariety = (
  row:
    | { variety?: string | null; fruit?: { v: string; n: number }[] }
    | null
    | undefined,
) => row?.variety || row?.fruit?.find((c) => c.n > 0)?.v || null;
export const cohortL = (c: { v: string }) => specOf(c.v)?.prime ?? 0;

// Recompute the render-facing summary of a row (stock, by-variety stock, stage) after any change.
export function refresh(s: State, row: PatchRow) {
  const st = { green: 0, prime: 0, soft: 0, rotten: 0 },
    by: PatchRow["by"] = {};
  row.fruit = row.fruit.filter((c) => c.n > 0);
  for (const c of row.fruit) {
    st[c.st] += c.n;
    const b = (by[c.v] ??= { green: 0, prime: 0, soft: 0 });
    b[c.st] += c.n;
  }
  const d = s.clock.day;
  row.rot = row.rot.filter((x) => d - x.d < P.aging.rottenShow);
  st.rotten = row.rot.reduce((a, x) => a + x.n, 0);
  row.stock = st;
  row.by = by;
  row.stage = stageOf(row);
}
function stageOf(row: PatchRow) {
  if (!row.open) return "bramble";
  if (row.plantedDay == null) return "tilled";
  const own = row.fruit.filter((c) => c.off != null);
  if (row.set && !own.length) return "done";
  if (own.some((c) => c.st !== "green")) return "ripe";
  let stage = "seeded";
  for (const [at, name] of P.stages) if (row.progress >= at) stage = name;
  return stage;
}
