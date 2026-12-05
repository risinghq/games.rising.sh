// What the season slice's files share: tuning aliases, the unlock gates and the small view helpers.
import { el, fmt } from "../dom.js";
import { T } from "../../sim/tuning.js";
import { LINES } from "../../sim/story.js";
import * as P from "../../sim/patch.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";

export const S = T.season,
  VT = T.varieties,
  L = LINES.season,
  NAMES = P.PATCH_LINES.names;
export const COL: Record<string, string> = {
  classic: "#d8762c",
  mini: "#eaa04a",
  white: "#e8e1cf",
  warty: "#c8a24c",
  cinderella: "#c4532a",
  blue: "#93a7a6",
};
export const dot = (v: string | undefined) =>
  el("span.vdot", { style: { background: COL[v ?? ""] || "var(--line)" } });
export const money = (n: number) => fmt.money(n);
/** The stand's weekend verbs are live. */
export const met = (s: State) => !!(s.unlocks.ringup || s.clock.year > 1);
export const unlocked = (s: State, flag: string) =>
  !!(own(s.unlocks, flag) || s.clock.year > 1);
export const rushOn = (s: State) =>
  s.season.you.rush >= 2 && s.clock.minute - s.season.you.last <= S.rush.window;
export const afterInset = (fn: FrameRequestCallback) =>
  requestAnimationFrame(() => requestAnimationFrame(fn));
export const go = (api: Api, to: string, row?: number) =>
  api.dispatch({ type: "season/go", to, row, quiet: true });
/** A refusal's reason as a sentence start: "no room" -> "No room". */
export const refusal = (r: { reason?: string | undefined }) =>
  `${(r.reason ?? "no")[0]?.toUpperCase() ?? ""}${(r.reason ?? "").slice(1)}`;

export const statBox = (
  n: string | number,
  label: string,
  cls?: string | undefined,
) =>
  el(
    "div.season-stat",
    { class: cls || null },
    el("b", { text: n }),
    el("span", { text: label }),
  );
export const stars = (n: number) =>
  "★★★★★".slice(0, Math.max(1, Math.min(5, Math.round(n)))) +
  "☆☆☆☆☆".slice(0, 5 - Math.max(1, Math.min(5, Math.round(n))));
