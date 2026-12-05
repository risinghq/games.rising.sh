// Genome basics: colour, shape, potential and phenotype.
import { type Colour, type Shape } from "../tuning.js";
import { clamp } from "../util.js";
import type { Genome } from "../state.js";
import { COLS, G, I, SIZE, type NumLocus } from "./ctx.js";

// ------------------------------------------------------------ genome basics
const sum2 = (g: Genome, i: NumLocus) => g.a[i] + g.b[i];
export const ri = (x: number, hi: number) => clamp(Math.round(x), 0, hi) || 0; // an allele (never -0, so genomes round-trip JSON)
export const sizeSum = (g: Genome) =>
  SIZE.reduce<number>((t, i) => t + sum2(g, i), 0);
const rank = (c: string) => COLS.findIndex((x) => x === c);
export const colourOf = (g: Genome): Colour =>
  COLS[Math.min(rank(g.a[I.COL]), rank(g.b[I.COL]))] ?? "W";
export function shapeOf(g: Genome): Shape {
  const t = Number(g.a[I.SHP] === "t") + Number(g.b[I.SHP] === "t");
  return t === 2 ? "tall" : t === 1 ? "round" : "flat";
}
// POT = 500 + 60 sizeSum + colourBonus + shapeBonus (raw); potentialEff adds inbreeding and hybrid vigour.
export const potential = (g: Genome) =>
  G.pot.base +
  G.pot.perSize * sizeSum(g) +
  G.pot.colour[colourOf(g)] +
  G.pot.shape[shapeOf(g)];
export const potentialEff = (g: Genome) =>
  potential(g) * (1 - G.inbreeding * (g.F || 0)) * (g.het ? G.hybridVigour : 1);
export function phenotype(g: Genome) {
  const colour = colourOf(g),
    shape = shapeOf(g),
    tgh = sum2(g, I.TGH);
  return {
    colour,
    shape,
    stripe: (g.stripe || 0) > 0,
    size: sizeSum(g),
    den: sum2(g, I.DEN),
    evenness: sum2(g, I.EVN) / 6,
    tgh,
    tough: G.tgh[tgh] ?? 1,
    pot: potential(g),
    F: g.F || 0,
  };
}
export const grandpaGenome = (): Genome => ({
  a: [...G.grandpa.a],
  b: [...G.grandpa.b],
  F: G.grandpa.F,
  het: false,
  anc: { grandpa: 1 },
  stripe: 0,
});
