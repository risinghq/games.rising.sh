// Genome constants, locus layout and the name tables.
import { T } from "../tuning.js";

/** The loci that hold a number (COL and SHP hold letters). */
export type NumLocus = 0 | 2 | 3 | 4 | 5 | 6;
export type Anc = Record<string, number>;
export const G = T.genetics,
  N = 8,
  LINK = G.link,
  COLS = G.colours;
export const I = {
  S1: 0,
  COL: 1,
  S2: 2,
  DEN: 3,
  S3: 4,
  EVN: 5,
  TGH: 6,
  SHP: 7,
} as const;
export const SIZE = [I.S1, I.S2, I.S3] as const;
export const MUTATING = [0, 2, 3, 4, 5, 6] as const;
export const STEP: Record<NumLocus, number> = {
  0: 3,
  2: 3,
  3: 3,
  4: 3,
  5: 3,
  6: 2,
}; // loci that mutate by +-1, and their max
export const LINE_NAMES: Readonly<Record<string, string>> = {
  vance: "Vance",
  tom: "Big Tom",
  mavis: "Mavis",
  hoot: "Hoot",
  vale: "Vale",
  lindqvist: "Lindqvist",
};
export const COLOUR_NAMES: Readonly<Record<string, string>> = {
  O: "Orange",
  S: "Salmon",
  T: "Tan",
  W: "White",
};
export const SHAPE_NAMES: Readonly<Record<string, string>> = {
  tall: "Tall",
  round: "Round",
  flat: "Flat",
};
export const commas = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
