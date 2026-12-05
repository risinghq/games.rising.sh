// Inheritance: gametes, ancestry shares and crosses.
import { next, type Rng } from "../rng.js";
import { clamp, round3 } from "../util.js";
import type { Genome, Haplotype } from "../state.js";
import { G, I, LINK, MUTATING, N, STEP, type Anc } from "./ctx.js";

// ------------------------------------------------------------ inheritance
// A gamete starts on a random haplotype and switches after locus i with probability LINK[i]. Mutation: 2% per allele
// on the stepped loci (+-1), 0.4% COL -> W, 0.2% a new stripe.
export function gamete(
  g: Genome,
  rng: Rng,
): { h: Haplotype; stripe: number; mut: string | null } {
  let h = next(rng) < 0.5 ? g.a : g.b,
    o = h === g.a ? g.b : g.a;
  const from: Haplotype[] = [];
  for (let i = 0; i < N; i++) {
    from.push(h);
    if (i < N - 1 && next(rng) < (LINK[i] ?? 0)) [h, o] = [o, h];
  }
  const at = (i: number) => from[i] ?? h;
  const out: Haplotype = [
    at(0)[0],
    at(1)[1],
    at(2)[2],
    at(3)[3],
    at(4)[4],
    at(5)[5],
    at(6)[6],
    at(7)[7],
  ];
  let mut: string | null = null;
  for (const i of MUTATING)
    if (next(rng) < G.mutate.step)
      out[i] = clamp(out[i] + (next(rng) < 0.5 ? -1 : 1), 0, STEP[i]);
  if (next(rng) < G.mutate.white && out[I.COL] !== "W") {
    out[I.COL] = "W";
    mut = "white";
  }
  let stripe = (g.stripe || 0) > 0 && next(rng) < g.stripe / 2 ? 1 : 0;
  if (next(rng) < G.mutate.stripe && !stripe) {
    stripe = 1;
    mut ??= "stripe";
  }
  return { h: out, stripe, mut };
}
// Founder-line shares, averaged at each cross; overlap is the shared share.
export function overlap(A: Anc = {}, B: Anc = {}) {
  let o = 0;
  for (const [k, a] of Object.entries(A)) {
    const b = B[k];
    if (b) o += Math.min(a, b);
  }
  return round3(Math.min(1, o));
}
function mix(A: Anc = {}, B: Anc = {}) {
  const out: Anc = {};
  for (const [k, v] of Object.entries(A)) out[k] = (out[k] || 0) + v / 2;
  for (const [k, v] of Object.entries(B)) out[k] = (out[k] || 0) + v / 2;
  const keep = Object.entries(out).filter(([, v]) => v >= 0.01),
    t = keep.reduce((a, [, v]) => a + v, 0) || 1;
  return Object.fromEntries(keep.map(([k, v]) => [k, round3(v / t)]));
}
// kind: 'self' F = 0.5 (1 + F_mother) · 'open' / 'cross' F = 0.5 overlap (1 + F̄) · 'sib' F = 0.25 (1 + 2 F̄).
// Hybrid vigour (x1.03) for a cross whose ancestries barely overlap.
export function cross(
  mother: Genome,
  father: Genome,
  rng: Rng,
  kind = "cross",
): Genome {
  const ga = gamete(mother, rng),
    gb = gamete(father, rng);
  const Fbar = ((mother.F || 0) + (father.F || 0)) / 2;
  const ov = kind === "self" ? 1 : overlap(mother.anc, father.anc);
  const F =
    kind === "self"
      ? 0.5 * (1 + (mother.F || 0))
      : kind === "sib"
        ? 0.25 * (1 + 2 * Fbar)
        : 0.5 * ov * (1 + Fbar);
  const g: Genome = {
    a: ga.h,
    b: gb.h,
    F: Math.round(F * 1e4) / 1e4,
    het: kind === "cross" && ov < G.hybridOverlap,
    anc: kind === "self" ? { ...mother.anc } : mix(mother.anc, father.anc),
    stripe: ga.stripe + gb.stripe,
  };
  const mut = ga.mut || gb.mut;
  if (mut) g.mut = mut;
  return g;
}
