// What every beat of the weigh-off shares: the overlay's panel and layer, the beat contract, and the small helpers that
// build and place DOM. The screen (index.ts) owns the overlay's lifetime; a beat only borrows these.
import { el } from "../dom.js";
import { portraitEl } from "../dialog.js";
import { T } from "../../sim/tuning.js";
import { LINES, SPEAKERS } from "../../sim/story.js";
import { PLACES } from "../../sim/layout.js";
import { heaviestId } from "../../sim/weighoff.js";
import { commas } from "../../sim/genetics.js";
import type { Action, State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { WeighoffEntry, WeighoffStep } from "../../sim/state.js";

export const WO = T.weighoff,
  L = LINES.wo,
  SC = PLACES.scale;
export interface WoFab {
  label: string;
  icon: string;
  onTap(): void;
}
/** One step of the cinematic: the FAB it offers, a per-frame tick, and its teardown. */
export interface WoBeat {
  fab?(): WoFab | null;
  frame?(s: State): void;
  exit?(): void;
}

/** Builds a step's panel and returns its beat, or null when the step is not its own. */
export type BeatBuilder = (s: State, st: WeighoffStep) => WoBeat | null;

export const UI: {
  api: Api | null;
  node: HTMLElement | null;
  panel: HTMLElement;
  layer: HTMLElement;
} = {
  api: null,
  node: null,
  panel: document.createElement("div"),
  layer: document.createElement("div"),
};

const SPEAKERS_BY_KEY: Record<string, { name: string }> = SPEAKERS;
export const now = () => performance.now();
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const ord = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
export const lb = (n: number | undefined) => `${commas(n ?? NaN)} lb`;
/** A weight the crowd may only guess at: the hundreds with the rest hidden ("12,3?? lb"). */
export function estHidden(est: number) {
  const h = String(Math.floor(est / 100));
  return `${h.length > 1 ? h.slice(0, -1) + "," + h.slice(-1) : h}?? lb`;
}
export const estText = (e: WeighoffEntry) =>
  e.gag ? "est. 1 (one)" : e.est ? `est. ${estHidden(e.est)}` : "won't say";

export const dispatch = (a: Action) => UI.api?.dispatch(a);
export const next = () => dispatch({ type: "weighoff/next" });
export const haptic = (ms: number) => UI.api?.haptic(ms);
/** The 3D scale's readout mirrors the DOM digits. */
export const readout = (text: string | number) => {
  UI.api?.R?.fx?.({
    type: "weighoff/readout",
    text: String(text).replace(/,/g, ""),
  });
};
export const proj = (x: number, y: number, z: number) =>
  UI.api?.R?.project?.(x, y, z) || { x: innerWidth / 2, y: innerHeight * 0.4 };

export function setPanel(...kids: (HTMLElement | null)[]) {
  const p = UI.panel;
  const flat = kids.flat().filter((k): k is HTMLElement => k != null);
  p.innerHTML = "";
  p.append(...flat);
  p.hidden = !flat.length;
  p.classList.remove("in");
  void p.offsetWidth;
  p.classList.add("in");
}
export const head = (eyebrow: string, title: string) =>
  el(
    "div.wo-head",
    {},
    el("div.eyebrow", { text: eyebrow }),
    el("h2", { text: title }),
  );
const portrait = (who: string, s: State | null) =>
  UI.api ? portraitEl(UI.api, who, s) : el("div.portrait");
export const bubble = (
  who: string,
  text: string | undefined,
  s: State | null,
) =>
  el(
    "div.wo-say",
    {},
    portrait(who, s),
    el(
      "div",
      {},
      el("b", { text: SPEAKERS_BY_KEY[who]?.name || who }),
      el("span", { text }),
    ),
  );
export const stamp = (text: string, cls = "") =>
  el("div.wo-stamp", { class: cls, text });
export { portrait };

export function pop(text: string, x: number, y: number, cls = "", ms = 1500) {
  const n = el("div.wo-pop", {
    class: cls,
    text,
    style: { left: `${x}px`, top: `${y}px` },
  });
  UI.layer.append(n);
  setTimeout(() => n.remove(), ms);
}
// A spectator by the scale has one thing to say about every pumpkin, and one better thing about the biggest of the day
// (the gag entries don't count, but they still get the compliment).
export function spectator(s: State, e: WeighoffEntry) {
  const p = proj(-13.9, 2.3, 13.3),
    gurt = e.id === heaviestId(s);
  for (const n of document.querySelectorAll(".wo-pop.say")) n.remove(); // one remark at a time
  pop(gurt ? L.spectator.gurt : L.spectator.big, p.x, p.y, "say", 6500);
}
