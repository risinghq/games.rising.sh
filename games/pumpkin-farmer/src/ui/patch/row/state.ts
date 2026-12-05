// What the Row sheet remembers between renders. While a row has nothing in the ground (May 20 to the end of the window)
// the sheet is the Planting Table (plan §3.8, rulings R3): the clock stops, October's four crates sit on top, and you drag
// the row's ripe window along a Sep-Oct strip. Once a row is in, the sheet is its status.
import { bump } from "../../dom.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { SEP1, planted } from "../shared.js";

export const ui: {
  row: number;
  variety: string;
  day: number | null;
  span: [number, number] | null;
  details: boolean;
  ask: ReturnType<typeof P.askGran> | null;
  /** Everything the sheet shows; update() rebuilds only when it changes. Set to '' to force a rebuild. */
  sig: string;
  open: boolean;
  mode: boolean | null;
  lastDay: number;
  drag: number | null;
  raf: number;
  bugged: Record<number, boolean>;
  bugsGone: Record<number, number>;
  bugBoxH: number;
} = {
  row: 0,
  variety: "classic",
  day: null,
  span: null,
  details: false,
  ask: null,
  sig: "",
  open: false,
  mode: null,
  lastDay: -1,
  drag: null,
  raf: 0,
  bugged: {},
  bugsGone: {},
  bugBoxH: 0,
};

/** The Table: a row with nothing in the ground yet, in the planting part of the year. */
export const tableMode = (s: State) => {
  const row = s.patch.rows[ui.row];
  return (
    s.clock.phase === "grow" &&
    !!s.unlocks.patch &&
    !!row?.open &&
    !planted(row) &&
    s.clock.day < SEP1
  );
};

/** The row a tap on the Patch station opens: the goal's, a buggy one, the lesson's, an empty one, a ripe one. */
export function defaultRow(s: State) {
  const g = s.story.goal?.target;
  if (g?.kind === "row" && typeof g.id === "number" && s.patch.rows[g.id]?.open)
    return g.id;
  const rows = s.patch.rows;
  const bug = rows.findIndex((row) => row.bugs > 0);
  if (bug >= 0) return bug;
  const step = P.lessonStep(s);
  if (step === "row1") return 0;
  if (step === "row2") return 1;
  if (s.clock.phase === "grow" && s.clock.day < SEP1) {
    const free = rows.findIndex(
      (row) => row.open && !planted(row) && !row.plan,
    );
    if (free >= 0) return free;
  }
  const ripe = rows.findIndex((row) => row.stock.prime > 0);
  return ripe >= 0 ? ripe : 0;
}

export const spanOf = (ts: number[]): [number, number] | null =>
  ts.length ? [Math.min(...ts), Math.max(...ts)] : null;

/**
 * What the Table starts a row on: its plan if it has one (to change it), else the row's default variety and no day yet
 * (there is never a default date: Plant waits for a weekend).
 */
export function resetPick(s: State) {
  const row = s.patch.rows[ui.row];
  const td = P.tableDefault(s, ui.row);
  ui.variety =
    row?.plan?.variety ||
    (row && P.displayVariety(row)) ||
    (typeof td === "string" ? td : "classic");
  ui.day = row?.plan?.day ?? null;
  ui.span =
    ui.day != null ? spanOf(P.ghostTargets(s, ui.variety, ui.day)) : null;
}

export function select(s: State, r: number, api: Api) {
  ui.row = r;
  ui.ask = null;
  resetPick(s);
  ui.sig = "";
  api.haptic(6);
  api.sound("tick");
  bump(document.querySelector<HTMLElement>("#sheet h2"), "squash");
}
