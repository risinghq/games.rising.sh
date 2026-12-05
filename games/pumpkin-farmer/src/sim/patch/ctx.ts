// Patch constants and small helpers shared by every part: tuning rows, calendar days, variety lookups.
import { T } from "../tuning.js";
import { dayOf } from "../calendar.js";
import { ROWS, rowZ } from "../layout.js";
import { hash32, own } from "../util.js";
import type { State } from "../types.js";

export const P = T.patch,
  G = P.growth,
  CAT = T.events.cat;
const VT = T.varieties;
export const TB = P.table,
  SH = P.shelf,
  FJ = P.fogJob,
  HV = P.hives; // [B] the Table, the crates, the June fog job, honey
const dCache = new Map<string, number>();
export const D = (x: string | number) => {
  if (typeof x === "number") return x;
  let d = dCache.get(x);
  if (d === undefined) dCache.set(x, (d = dayOf(x)));
  return d;
};
export const SEP1 = D("Sep 1"),
  OCT1 = D("Oct 1"),
  JUN1 = D("Jun 1");
export const SY = T.story.y1; // [B] year 1's lesson days
// earlier lessons (patch, Marlene, giant) the barn goal may replace; never an urgent one like a creak
export const STALE_GOALS = new Set([
  "plant",
  "plan",
  "plan2",
  "patchWater",
  "bugs",
  "honey",
  "marlene",
  "water",
  "kelp",
  "measure",
  "shade",
  "rituals",
]);
export const rowCentre = (r: number) => ({
  x: (ROWS.x0 + ROWS.x1) / 2,
  z: rowZ(r),
});
export const VARIETIES = Object.keys(VT);
/** A variety's tuning row, or undefined for no variety. */
export const specOf = (v: string | null | undefined) =>
  v ? own(VT, v) : undefined;
export const yieldOf = (v: string | null | undefined) => specOf(v)?.fruit ?? 0;
export const fail = (
  reason: string,
  extra?: { confirm: string; quiet: boolean } | undefined,
) => ({ ok: false, reason, ...extra });
export const grows = (s: State) => s.clock.phase === "grow";
export const live = (s: State) =>
  s.clock.phase === "grow" || s.clock.phase === "october";
export const u01 = (...k: (string | number)[]) => hash32(...k) / 4294967296; // stable per-key noise for bots (never consumes a stream)
