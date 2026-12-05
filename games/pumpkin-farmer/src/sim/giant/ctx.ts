// Shared constants and small helpers for the giant pumpkin.
import { T } from "../tuning.js";
import { dayOf } from "../calendar.js";
import { own } from "../util.js";
import { PLACES } from "../layout.js";
import { LINES } from "../story.js";
import type { State, ActionResult } from "../types.js";
import type { FeedRow } from "../tuning.js";
import type { GiantPlant } from "../state.js";

export const feedRow = (id: string): FeedRow =>
  own(T.giant.feed, id) ?? T.giant.feed.none;
export const GT = T.giant,
  CAT = T.events.cat,
  Y1 = T.story.y1,
  GL = LINES.giant,
  GC = LINES.giantCards;
export const D = (x: string | number) => dayOf(x);
export const fail = (reason: string) => ({ ok: false, reason });
export const ok: ActionResult = { ok: true };
export const clean = (x: unknown, n: number) =>
  String(x ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
export const growing = (s: State) =>
  s.clock.phase === "grow" || s.clock.phase === "october";
export const Lf = (t: number) =>
  1 / (1 + Math.exp(-GT.logistic.k * (t - GT.logistic.mid)));
export const RANK = { light: 0, normal: 1, heavy: 2 };
export const rankOf = (r: string) => own(RANK, r) ?? 1;
export const RITUALS = ["talk", "hat", "moon", "radio", "secret"];
export const EFFECTS = ["growth", "creak", "rho"] as const;
export type Effect = (typeof EFFECTS)[number];
/** A plant that has set fruit. */
export type Fruiting = GiantPlant & { setDay: number };
export const RADIO = ["shanties", "jazz", "borers"];
export const GLIDE = {
  x: PLACES.giant.x + 0.3,
  z: PLACES.giant.z + 0.4,
  zoom: 1.6,
};
