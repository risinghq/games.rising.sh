import type { VARIETY } from "../kit.js";
import type { PatchRow, PatchRowBy } from "../../sim/state.js";
import type { SlotKind } from "./constants.js";

/** One variety's look (kit's VARIETY row). */
export type VarietyArt = (typeof VARIETY)[keyof typeof VARIETY];
/** A display slot: which (variety, state) it holds; c 0 empty, 1 green, 2 prime, 3 soft. */
export interface Slot {
  c: number;
  v: string | null;
}
/** What view() normalises a sim row into for drawing. */
export interface RowView {
  open: boolean;
  v: string | null;
  planted: boolean;
  prog: number;
  by: Record<string, PatchRowBy>;
  rotten: number;
  health: number;
  bugs: number;
  mildew: number;
  shiny: boolean;
  done: boolean;
  late: boolean;
  plan: string | null;
  set: number;
  furrow: boolean;
  flag: string | null;
  grazed: number;
}
/** The part of a sim row (or a fixture / the demo diorama) view() tolerates. */
export type RowLike = Partial<PatchRow> & Pick<PatchRow, "open">;
/** Per-row draw state: the signature the instances were last drawn for, and the live animation fields. */
export interface RowState {
  sig: string;
  kind: SlotKind | null;
  slots: Slot[] | null;
  bounce: number;
  soil: string;
  bugs: number;
  shiny: boolean;
  w: RowView | null;
  squishT: number;
  dryDrawn: boolean;
  perk: number;
  bounceNow: number;
}

export const newRowState = (): RowState => ({
  sig: "",
  kind: null,
  slots: null,
  bounce: 0,
  soil: "",
  bugs: 0,
  shiny: false,
  w: null,
  squishT: 0,
  dryDrawn: false,
  perk: 0,
  bounceNow: 0,
});
