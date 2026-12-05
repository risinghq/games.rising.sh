// Shared constants and small helpers for the weigh-off.
import { T, RIVAL_IDS } from "../tuning.js";
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { LINES } from "../story.js";
import * as gen from "../genetics.js";
import type { State } from "../types.js";
import type { WeighoffEntry, WeighoffStep } from "../state.js";

export const WO = T.weighoff,
  RV = T.rivals,
  PZ = T.prizes,
  L = LINES.wo,
  NW = WO.nightWatch,
  LF = WO.lift;
export const RIVALS = RIVAL_IDS;
export const STAGES = [
  "eve",
  "watch",
  "dawn",
  "arrive",
  "lift",
  "inspect",
  "pretty",
  "heavy",
  "results",
];
export const STAGE_OF = {
  eve: "eve",
  watch: "watch",
  dawn: "dawn",
  arrive: "arrive",
  welcome: "arrive",
  lift: "lift",
  inspect: "inspect",
  pretty: "pretty",
  weigh: "heavy",
  results: "results",
} satisfies Record<WeighoffStep["k"], string>;
export const fail = (reason: string) => ({ ok: false, reason });
export const wordsOf = (n: number) =>
  [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
  ][n] ?? String(n);
export const commas = gen.commas;
// a private stream for cosmetic draws (judges' cards, the Night Watch layout): never shifts anybody's rolls
export const hrng = (s: State, ...k: string[]) =>
  makeRng(hash32(s.seed, s.clock.year, "weighoff", ...k));

// The raccoons' disguise for a year: one line per year to the fourth, then the fourth stays.
export const gagLine = (year: number) =>
  [L.gag[1], L.gag[2], L.gag[3], L.gag[4]][Math.min(year, 4) - 1] ?? L.gag[4];
export const gagW = (year: number) =>
  [WO.gag.W[1], WO.gag.W[2], WO.gag.W[3], WO.gag.W[4]][Math.min(year, 4) - 1] ??
  WO.gag.W[4];

/** An entry that has been weighed: its weight is set. */
export type Weighed = WeighoffEntry & { W: number };
export const isWeighed = (e: WeighoffEntry): e is Weighed =>
  e.weighed && e.W !== undefined;
