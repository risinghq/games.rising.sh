// What the Giant UI shares: the sheet's bookkeeping, which plot it shows, and the names the sheet prints.
import { PLACES } from "../../sim/layout.js";
import { T } from "../../sim/tuning.js";
import { plantOf, hasFruit } from "../../sim/giant.js";
import type { State } from "../../sim/types.js";
import type { GiantPlant } from "../../sim/state.js";
import type { Api } from "../types.js";
import type { Part, Seg } from "./kit.js";

export const GT = T.giant,
  GX = PLACES.giant.x,
  GZ = PLACES.giant.z;

/** What the open sheet remembers between syncs. */
export interface SheetState {
  parts?: Part[];
  tabs?: Seg;
  key?: string;
  body?: HTMLElement;
}
/** Sheet bookkeeping that survives renders. `render` is set by sheet.ts so tabs can ask for a rebuild without importing it. */
interface UiState {
  open: boolean;
  tab: string;
  plot: number;
  api: Api | null;
  tin: number;
  knock: string | null;
  st?: SheetState;
  lastGoal?: string;
  render?: (body: HTMLElement, s: State, api: Api) => void;
}
export const UI: UiState = {
  open: false,
  tab: "care",
  plot: 1,
  api: null,
  tin: 0,
  knock: null,
};

export const set = (n: ChildNode | null, v: string | undefined | null) => {
  if (n && n.textContent !== String(v)) n.textContent = v ?? null;
};
export const growing = (s: State | null) =>
  s?.clock.phase === "grow" || s?.clock.phase === "october";
export const nameOf = (p: GiantPlant | null) =>
  p?.name || (hasFruit(p) ? "Your giant" : "Your seedling");
export const plot = (s: State): GiantPlant =>
  plantOf(s, UI.plot === 2 && s.giant.plot2 ? 2 : 1) ?? s.giant;
export const RADIO_NAMES: Record<string, string> = {
  shanties: "Shanties",
  jazz: "Smooth jazz",
  borers: "The Vine Borers",
};
export const FEED_NAMES: Record<string, string> = {
  none: "None",
  kelp: "Kelp",
  fish: "Fish",
  both: "Both",
};

/** Rebuild the open sheet from the current state. */
export function refresh(api: Api) {
  const st = UI.st,
    s = api.s();
  if (st?.body && UI.open && s) UI.render?.(st.body, s, api);
}
