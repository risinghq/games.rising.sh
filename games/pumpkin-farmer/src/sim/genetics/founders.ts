// Founder lines for rivals, the Cove pool and pollen packs.
import { rivalOf, type Founder, type FounderId } from "../tuning.js";
import { next, gauss, weighted, int, type Rng } from "../rng.js";
import type { Genome, Haplotype } from "../state.js";
import { G } from "./ctx.js";
import { ri } from "./genome.js";

// ------------------------------------------------------------ founder lines
// Allele mean m = (W - 500 - 60 h) / 360; heavy haplotypes (chance h) carry +heavyShift on S1 and S3, a pale colour
// and low evenness, so heavy and pretty pull apart; the base mean is lowered so the line still averages m.
const isFounder = (id: string): id is FounderId =>
  Object.hasOwn(G.founders, id);
const founderOf = (line: string): Founder =>
  G.founders[isFounder(line) ? line : "cove"];
export function founderGenome(
  line: string,
  rng: Rng,
  opts: { W?: number; sub?: number } = {},
): Genome {
  const L = founderOf(line);
  const W =
    opts.W ??
    (Array.isArray(L.W) ? L.W[0] + next(rng) * (L.W[1] - L.W[0]) : L.W);
  const m = (W - G.pot.base - 60 * L.h) / G.founderDiv,
    mb = m - (2 / 3) * L.h * G.heavyShift,
    sd = L.sizeSd ?? G.sizeSd;
  const hap = (): Haplotype => {
    const heavy = next(rng) < L.h;
    const size = (shift: number) => ri(mb + shift + sd * gauss(rng), 3);
    const s1 = size(heavy ? G.heavyShift : 0),
      s2 = size(0),
      s3 = size(heavy ? G.heavyShift : 0);
    const col =
      weighted(rng, Object.entries(heavy ? L.heavyCol : L.col)) ?? "O";
    const den = ri(L.den + 0.8 * gauss(rng), 3);
    const evn = ri(L.evn + (heavy ? G.evnHeavy : 0) + 0.7 * gauss(rng), 3);
    const tgh = ri(L.tgh + 0.5 * gauss(rng), 2);
    return [
      s1,
      col,
      s2,
      den,
      s3,
      evn,
      tgh,
      next(rng) < L.t[heavy ? 1 : 0] ? "t" : "f",
    ];
  };
  const id =
    line === "cove" ? `cove${opts.sub ?? int(rng, 1, L.subLines ?? 1)}` : line;
  return { a: hap(), b: hap(), F: 0, het: false, anc: { [id]: 1 }, stripe: 0 };
}
export const rivalGenome = (id: string, rng: Rng, W?: number) =>
  founderGenome(id, rng, { W: W ?? rivalOf(id)?.W0 });
