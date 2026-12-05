// The Grange: prices, offers and sales.
import { rivalOf } from "../tuning.js";
import { makeRng, next, gauss, shuffle } from "../rng.js";
import { round5, hash32 } from "../util.js";
import { LINES } from "../story.js";
import type { State } from "../types.js";
import type { GeneticsOffer } from "../state.js";
import { G, LINE_NAMES, commas } from "./ctx.js";
import { founderGenome } from "./founders.js";

// ------------------------------------------------------------ the Grange
export const seedPrice = (W: number) =>
  round5(G.grange.seedK * (W / 1000) ** 3);
export const pollenPrice = (W: number) =>
  round5(G.grange.pollenK * seedPrice(W));
export const saleValue = (W: number, place: number | null | undefined) =>
  round5(G.sales.k * seedPrice(W) * (G.sales.place[(place || 0) - 1] ?? 1));
// STAND-IN until the weigh-off slice records each rival line's last official weight in s.weighoff.lines[id] = { W, year }:
// design §8 W = W0 (1 + g)^(y - 1) exp(N(0, sd)), from a private stream so it never shifts anybody's rolls.
export function rivalStandIn(s: State, id: string, y: number) {
  const R = rivalOf(id),
    r = makeRng(hash32(s.seed, y, "rivalStandIn", id));
  if (!R) return 0;
  return Math.round(
    R.W0 * (1 + R.g) ** (Math.max(1, y) - 1) * Math.exp(R.sd * gauss(r)),
  );
}
// Ingrid's pollen reaches the Grange only in winters when the ferry runs (a private roll, so it never shifts anybody's
// dice): the legend's genes arrive in a different year for every farm, and the Cove record stays a multi-year chase.
const ferryRan = (s: State, year: number) =>
  next(makeRng(hash32(s.seed, year, "ferry"))) <
  (G.founders.lindqvist.ferry ?? 0);
const RIVALS = ["vance", "tom", "mavis", "hoot", "vale"] as const;
export function lineWeights(s: State, year: number) {
  const out: Record<string, number> = {};
  for (const id of RIVALS)
    out[id] = s.weighoff?.lines?.[id]?.W ?? rivalStandIn(s, id, year - 1);
  const L = G.founders.lindqvist;
  if (year >= (L.fromYear ?? 0) && (L.ferry == null || ferryRan(s, year)))
    out.lindqvist = Array.isArray(L.W) ? L.W[0] : L.W;
  return out;
}
// Seeds carry the line, not the luck (regression to the mean, the lesson of Grandpa's tin): a line named by one official
// weight breeds like popMean + h2 (W - popMean), so a lucky year's label and a visiting legend's record overstate the genes.
export const breedingWeight = (W: number, R = G.regress) =>
  R ? Math.round(R.mean + R.h2 * (W - R.mean)) : W;
// 3 seed lots and 3 pollen packs from rival lines named by their last official weights, Lindqvist's pollen from Y4 when
// the ferry runs, and the mystery packet. Offers carry their genomes, so what you see is what you get.
export function grangeOffers(
  s: State,
  year: number,
  rng = makeRng(hash32(s.seed, year, "grange")),
): GeneticsOffer[] {
  const W = lineWeights(s, year),
    lines = Object.keys(W).filter((k) => k !== "lindqvist"),
    Gr = G.grange,
    out: GeneticsOffer[] = [];
  const wOf = (id: string) => W[id] ?? 0;
  const label = (id: string) => `${commas(wOf(id))} ${LINE_NAMES[id] ?? id}`;
  for (const id of shuffle(rng, lines).slice(0, Gr.lots)) {
    const seeds = Array.from({ length: Gr.lotSeeds }, () =>
      founderGenome(id, rng, { W: breedingWeight(wOf(id)) }),
    );
    out.push({
      id: `g${year}s${id}`,
      kind: "seed",
      line: id,
      W: wOf(id),
      name: label(id),
      price: seedPrice(wOf(id)),
      genomes: seeds,
    });
  }
  const pl = shuffle(rng, lines).slice(0, Gr.pollen);
  if (W.lindqvist) pl.push("lindqvist");
  for (const id of pl)
    out.push({
      id: `g${year}p${id}`,
      kind: "pollen",
      line: id,
      W: wOf(id),
      name: label(id),
      price: pollenPrice(wOf(id)),
      genome: founderGenome(id, rng, { W: breedingWeight(wOf(id)) }),
    });
  out.push({
    id: `g${year}m`,
    kind: "mystery",
    line: "mystery",
    W: null,
    name: LINES.genetics.mystery,
    price: Gr.mystery,
    genomes: [founderGenome("mystery", rng)],
  });
  return out;
}
