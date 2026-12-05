// Shared dice, lines, toasts and row reads for the visitors.
import { T } from "../tuning.js";
import { monthOf } from "../calendar.js";
import { MISCHIEF_ENTRY } from "../layout.js";
import { makeRng, next } from "../rng.js";
import { hash32 } from "../util.js";
import { line, fresh } from "../story.js";
import type { State, Ctx, FreshEntry } from "../types.js";
import type { PatchRow } from "../state.js";

export const M = T.mischief,
  PM = M.pamela,
  SPOT = MISCHIEF_ENTRY.spots;
export const grows = (s: State) => s.clock.phase === "grow";
export const inMonths = (s: State, months: readonly string[]) =>
  months.includes(monthOf(s.clock.day));
export const yr = <V>(arr: readonly V[], s: State): V | undefined =>
  arr[Math.min(s.clock.year, arr.length) - 1];
// keyed dice (a hash of seed, year, day and what for): visitors never move a stream, so the farm under them plays the same
export const u = (s: State, ...k: string[]) =>
  next(makeRng(hash32(s.seed, s.clock.year, s.clock.day, "mischief", ...k)));
export const keyed = (s: State, ...k: string[]) =>
  makeRng(hash32(s.seed, s.clock.year, s.clock.day, "mischief", ...k));
export const say = (
  s: State,
  _ctx: Ctx,
  key: string,
  list: readonly FreshEntry[],
  rng = keyed(s, key),
) => line(s, fresh(s, rng, key, list) ?? "");
export const toast = (
  ctx: Ctx,
  text: string,
  icon = "sparkle",
  cls = "event",
) => ctx.emit({ type: "toast", text, cls, icon });
export function meet(s: State, id: string) {
  const m = (s.mischief.met[id] ||= { y: 0, n: 0, first: s.clock.year });
  m.y = s.clock.year;
  m.n++;
  return m.n === 1;
}
export const rowsOf = (s: State) => s.patch?.rows || [];
export const growingRow = (row: PatchRow | undefined): boolean =>
  !!row &&
  row.open &&
  row.plantedDay != null &&
  ["sprouts", "vines", "flowers", "green"].includes(row.stage);
export const growingIdx = (s: State): number[] =>
  rowsOf(s).flatMap((r, i) => (growingRow(r) ? [i] : []));
export const bugsOf = (s: State, i: number) => rowsOf(s)[i]?.bugs ?? 0;
export const at = (x: number, z: number, y = 0.6) => ({ x, y, z });

// The visitor leaves (her own way, or startled): the ✦ goes with her if it is still up (she was seen, not met).
export function endVisit(s: State, ctx: Ctx, why: string, text?: string) {
  const v = s.mischief.visit;
  if (!v) return;
  s.mischief.visit = null;
  if (s.mischief.pin?.id === v.id) s.mischief.pin = null;
  ctx.emit({ type: "mischief/leave", id: v.id, x: v.x, z: v.z, why });
  if (text) toast(ctx, text, "sparkle", "");
}
