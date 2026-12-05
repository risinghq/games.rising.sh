import { el, fmt } from "../dom.js";
import { T } from "../../sim/tuning.js";
import { label, dayOf, dowName, isWeekend } from "../../sim/calendar.js";
import { own } from "../../sim/util.js";
import * as P from "../../sim/patch.js";
import type { State } from "../../sim/types.js";
import type { PatchRow } from "../../sim/state.js";

export const VT = T.varieties,
  TP = T.patch,
  B = TP.bugs;
export const SEP1 = dayOf("Sep 1"),
  OCT1 = dayOf("Oct 1");

const NAMES = P.PATCH_LINES.names;
export const nameOf = (v: string | null | undefined) =>
  v ? String(own(NAMES, v) ?? v) : "";
const COLORS = {
  classic: "#d8762c",
  mini: "#eaa04a",
  white: "#e8e1cf",
  warty: "#c8a24c",
  cinderella: "#c4532a",
  blue: "#93a7a6",
};
export const varietyColor = (v: string | null | undefined) =>
  v ? own(COLORS, v) : undefined;

export const live = (s: State) =>
  s.clock.phase === "grow" || s.clock.phase === "october";
export const weekendNow = (s: State) =>
  s.clock.phase === "october" && isWeekend(s.clock.day);
export const planted = (row: PatchRow | null | undefined) =>
  !!row && row.open && row.plantedDay != null;

export const dot = (v: string | null | undefined, cls = "") =>
  el("span.vdot", {
    class: cls || null,
    style: { background: varietyColor(v) || "var(--line)" },
  });
export const money = (n: number) => fmt.money(n);
export const saleWord = (d: number) => `${dowName(d)} ${label(d)}`;

export function meter(frac: number, cls = "") {
  return el(
    "span.meter2",
    { class: cls || null },
    el("i", {
      style: { width: `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%` },
    }),
  );
}
