// The lessons' state and the planning predicates the Table and the crates share.
import type { State } from "../types.js";
import type { PatchRow } from "../state.js";
import { SH } from "./ctx.js";
import { planted, rowsOf } from "./rows.js";

// ============================================================ [B] the Planting Table and the October crates
// (plan §3.8, §3.9; rulings R2, R3, R4, R8, R9, R13, R14). What the player should feel at each step, and what makes it so:
//   May 20, the Table  "I can think": the clock stops while it is open (ui/clock.js, registerPlanning). Gran teaches row 1
//                      (Classics, W1) and row 2 (Minis, your pick), then hands over: "W4's the big one". Dragging a row's
//                      ripe window fills October's crates live; the weekends are magnets (targetDay), so nobody ever asks
//                      "which day should I pick?". Closing: "I made October." (the planned First; Gran's line if it's good)
//   June, sowing days  "my plan is happening": each row goes in on its morning as one beat (a moment, with Grandpa's note
//                      when one is due and the first-row banner), its stake flag pops, the dust puffs, Biscuit runs it.
//   A dry spell        "W1 is slipping, water now!": a slip names the weekend, the cause and the row. It is a threat (the
//                      clock slows), only for something you can fix, and never twice for a weekend in 5 days.
//   All summer         a calm heartbeat: Gran's tally every second Sunday, only when a crate moved, always with a lever
//                      (rulings R9); "Row 1 set 104 Classics. W1's crate is real now." as a toast.
//   Jul 10             an empty row: Gran asks once, one tap (rulings R14). Never a solver: doing nothing leaves it empty.
//   Years 2+, Apr 20   Gran opens the Table with last October in one line (rulings R13); her usual fills what's left on Jun 1.
// State: s.patch.shelfLast (the crates as of this morning: levels, stages, the high-water mark a slip falls from, the next
//   tally), s.patch.sown { [row]: day } (this year's sowing days), row.lost { dry, fog } (growth days lost), row.told
//   (milestones said: 1 flower, 2 set), row.slow (a slow start's days left), row.setDay, s.patch.b = { handover, honey,
//   honeyLast, safety, y2, window, lapse, fogJobs } (the lessons' progress this year).
// Out-events: patch/sowing { rows, x, z, zoom } (the morning's rows go in: dust, flags, Biscuit), patch/crate { i, stage,
//   level, was } (a crate changed), alert shelfSlip { w, cause, row }, plus moments 'sowing', 'tally', 'honeyLesson', toasts.
export const levelOf = (met: number) =>
  SH.levels.filter((x) => met >= x - 1e-9).length;
export const CRATE_STAGE = {
  tilled: "planned",
  seeded: "growing",
  sprouts: "growing",
  vines: "growing",
  flowers: "flowering",
  green: "set",
  ripe: "ripe",
  done: "ripe",
};
export const freshB = () => ({
  handover: false,
  planned: false,
  honey: false,
  honeyLast: null,
  safety: false,
  window: false,
  lapse: false,
  fogJobs: 0,
  sowAt: null,
});
export const bState = (s: State) => (s.patch.b ??= freshB());
export const isPlanned = (row: PatchRow | undefined) =>
  !!row?.open && (planted(row) || !!row.plan);
export const allPlanned = (s: State) =>
  rowsOf(s).every((row) => !row.open || isPlanned(row));
export const y1 = (s: State) => s.clock.year === 1;
