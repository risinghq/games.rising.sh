// Seeds and genetics (design §6 "Seeds and genetics"): an 8-locus diploid genome with linkage and recombination,
// mutation, inbreeding F, founder-line ancestry, hybrid vigour, the POT formula, phenotype and Prettiest features,
// Grandpa's seed, founder lines for rivals / the Cove pool / pollen packs, seed lots of 6 with a plumpness hint,
// pedigree names, the Grange, seed sales and the winter seed choice.
//
// What the player should feel (design §13), and the numbers that make it so (tests/sim/genetics.test.js,
// tests/balance/giant-breeding.test.js):
//   Grandpa's tin    lineage and hope: "1,147 Okafor ('98)". His seeds average far less than 1,147 (POT 828):
//                    regression to the mean hands you a goal, beat Grandpa.
//   Seed lot of 6    legacy, next year's bet: six cards, each a little different; "Plump" is tempting and right
//                    only some of the time (correlation ~0.3).
//   Self             the trap: F climbs 0.125 -> 0.56 -> 0.78, so each year is quietly lighter (>= 12% by Y4).
//                    A quarter of the seeds come out tan: heavier but plainer, so heavy-vs-pretty appears by itself.
//   Open             a safe step up: Cove fathers are weak but fresh blood (F stays ~0).
//   Buy (Grange)     the catch-up tool: a known heavy line, at a price that climbs with the cube of its weight.
//   Cross            the get-ahead tool: new blood gets hybrid vigour; with two plots (Y3) you select the better
//                    line, and crossing + selection overtakes buying by Y5.
//   Heavy vs pretty  pale and flat add potential; S1 rides with tan, S3 with blotchy skin. corr(POT, pretty) over
//                    founder genomes sits between -0.45 and -0.2, so a Double Crown line takes deliberate crosses.
//
// Genome (plain JSON): { a: [S1, COL, S2, DEN, S3, EVN, TGH, SHP], b: [...], F, het, anc: { line: share }, stripe, mut? }
//   S1-S3, DEN, EVN 0..3; TGH 0..2; COL 'O' | 'S' | 'T' | 'W' (O > S > T > W, white only when WW); SHP 't' | 'f';
//   stripe 0..2 striped haplotypes (cosmetic, dominant); mut 'white' | 'stripe' when a gamete mutated.
// Seed (plain JSON): { id, name, short, year, source: 'tin'|'own'|'grange'|'mystery'|'moss', genome, F, plump,
//   mother: { short, seed, weight, est, pct, colour, shape, stripe, dmg, name, year }, father: { kind, name, line } }
// Pollen pack: { id, line, W, name, price, genome }
// s.genetics = { seeds: [seed], pollen: [pack], plant: [seedId | null, seedId | null] (next spring's plot 1 / plot 2),
//               offers: [offer] (this winter's Grange), lotYear, sold (seeds sold this winter), nextId }
//
// Exports other slices call (the weigh-off / winter slice builds the Seeds and Grange screens on these):
//   makeSeedLot(s, giant, opts?) -> seeds        scoopSeeds(s, ctx, giant) -> seeds (idempotent per year; adds to the tin)
//   seedCard(seed) -> display data               pedigreeName({ surname, weight, est, dmg, seedShort, father }) -> { short, name }
//   founderGenome(line, rng, { W, sub }?)        rivalGenome(id, rng, W?)        cross(mother, father, rng, kind)
//   phenotype(genome)   potential(genome)   potentialEff(genome)   prettyFeatures(s, giant)   judgeScores(features)
//   prettyScore(features)   grangeOffers(s, year, rng?)   seedPrice(W)   pollenPrice(W)   saleValue(W, place)
// Actions: genetics/choose { id, plot }, genetics/buy { id }, genetics/sell { id }.
// Out-events: { type: 'genetics/lot', n, name }, { type: 'genetics/bought', id, kind }.
export { LINE_NAMES, COLOUR_NAMES, SHAPE_NAMES, commas } from "./ctx.js";
export {
  sizeSum,
  colourOf,
  shapeOf,
  potential,
  potentialEff,
  phenotype,
  grandpaGenome,
} from "./genome.js";
export { gamete, overlap, cross } from "./inheritance.js";
export { founderGenome, rivalGenome } from "./founders.js";
export { prettyFeatures, judgeScores, prettyScore } from "./pretty.js";
export type { PrettyFeatures } from "./pretty.js";
export {
  grandpaName,
  pedigreeName,
  plumpHint,
  tinSeeds,
  makeSeedLot,
  scoopSeeds,
  seedCard,
} from "./seeds.js";
export {
  seedPrice,
  pollenPrice,
  saleValue,
  rivalStandIn,
  lineWeights,
  breedingWeight,
  grangeOffers,
} from "./grange.js";
export { autoPick, seedsForSpring, takeSeed } from "./choose.js";
import { rivalOf } from "../tuning.js";
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { has, forYear, canAfford } from "../economy.js";
import type { Action, SimModule, Breed } from "../types.js";
import type { GeneticsOffer, GeneticsSeed } from "../state.js";
import { PLUMP, autoPick, seedsForSpring } from "./choose.js";
import { G, LINE_NAMES } from "./ctx.js";
import { colourOf, shapeOf } from "./genome.js";
import { breedingWeight, grangeOffers, saleValue } from "./grange.js";
import { overlap } from "./inheritance.js";
import { newId, seedOf, tinSeeds } from "./seeds.js";

// ------------------------------------------------------------ module
const fail = (reason: string) => ({ ok: false as const, reason });
// Breeding preferences per bot policy (policies may carry their own `breed` object; tests pass custom ones):
//   pick: 'plump' | 'first'   buy: 'pollen' | 'seed' | null   (the pollination card's default uses an owned pack)
//   sell: n   sell up to n of your own weighed seeds a winter (from the winter before Y3), keeping the best `keep` (default 3)
const BREED: Record<string, Breed> = {
  balanced: { pick: "plump", buy: "pollen", sell: 3 },
  novice: { pick: "first", buy: null },
};

export default {
  id: "genetics",
  init(s) {
    s.genetics = {
      seeds: [],
      pollen: [],
      plant: [null, null],
      offers: [],
      lotYear: 0,
      sold: 0,
      nextId: 1,
    };
    s.genetics.seeds = tinSeeds(s);
    s.genetics.plant = [s.genetics.seeds[0]?.id ?? null, null];
  },
  phase(s, _ctx, _from, to) {
    if (to === "winter") {
      s.genetics.offers =
        s.clock.year + 1 >= G.grange.fromYear
          ? grangeOffers(s, s.clock.year + 1)
          : [];
      s.genetics.sold = 0;
      s.genetics.plant = [null, null];
    }
  },
  newYear(s) {
    seedsForSpring(s);
  },
  actions: {
    "genetics/choose": (s, a, ctx) => {
      const S = s.genetics,
        plot = a.plot === 2 ? 2 : 1,
        slot = plot === 2 ? 1 : 0,
        other = plot === 2 ? 0 : 1,
        seed = S.seeds.find((x) => x.id === a.id);
      if (!seed) return fail("no such seed in the tin");
      if (s.clock.phase !== "winter") return fail("seeds are chosen in winter");
      if (plot === 2 && !has(s, "plot2", forYear(s)))
        return fail("needs the second giant plot");
      if (S.plant[other] === seed.id) S.plant[other] = null;
      S.plant[slot] = seed.id;
      ctx.goalDone("pickSeed"); // the Halloween goal's second half (winter.js)
      return { ok: true };
    },
    "genetics/buy": (s, a, ctx) => {
      const S = s.genetics,
        o = S.offers.find((x) => x.id === a.id);
      if (s.clock.phase !== "winter") return fail("the Grange opens in winter");
      if (!o || o.bought) return fail(o ? "already bought" : "not on offer");
      const head = o.kind === "pollen" ? null : o.genomes[0];
      if (o.kind !== "pollen" && !head) return fail("an empty lot");
      if (!canAfford(s, o.price)) return fail("not enough cash");
      ctx.money(-o.price, o.kind === "pollen" ? "pollen" : "seed");
      o.bought = true;
      const r = makeRng(hash32(s.seed, s.clock.year, "grange-buy", o.id));
      if (o.kind === "pollen")
        S.pollen.push({
          id: newId(s, "p"),
          line: o.line,
          W: o.W,
          name: o.name,
          price: o.price,
          genome: o.genome,
        });
      else if (head) {
        const mother: GeneticsSeed["mother"] = {
          short: o.name,
          seed: null,
          weight: o.W,
          est: null,
          pct: null,
          colour: colourOf(head),
          shape: shapeOf(head),
          stripe: false,
          dmg: false,
          name: LINE_NAMES[o.line] || "mystery",
          year: s.clock.year,
        };
        const fresh = o.genomes.map((genome) =>
          seedOf(s, genome, r, {
            name: o.name,
            short: o.name,
            source: o.kind === "mystery" ? "mystery" : "grange",
            mother,
            father: { kind: "open", name: "open", line: o.line },
          }),
        );
        S.seeds.push(...fresh);
        const first = fresh[0];
        if (a.plant && first) S.plant[0] = first.id; // "buy and plant this one"
      }
      ctx.emit({ type: "genetics/bought", id: o.id, kind: o.kind });
      ctx.emit({ type: "sound", name: "ching" });
      return { ok: true };
    },
    "genetics/sell": (s, a, ctx) => {
      const S = s.genetics,
        seed = S.seeds.find((x) => x.id === a.id);
      if (s.clock.phase !== "winter" || forYear(s) < G.sales.fromYear)
        return fail("seed sales open in the winter before year 3");
      if (!seed || seed.source !== "own" || !seed.mother.weight)
        return fail("only your own weighed seeds sell");
      if (S.sold >= G.sales.max) return fail("three a winter. Folks talk.");
      const v = saleValue(seed.mother.weight, s.giant?.result?.place);
      S.seeds.splice(S.seeds.indexOf(seed), 1);
      S.sold++;
      ctx.money(v, "seedSales");
      return { ok: true, value: v };
    },
  },
  // Winter: buy what the policy likes (a bought seed lot is planted at once), else plant per the policy's pick. The
  // pollination card's default answer uses an owned pollen pack, so buying pollen is all a crossing bot needs.
  bot(s, _ctx, P) {
    if (s.clock.phase !== "winter") return;
    const B = P.breed ?? BREED[P.name];
    if (!B) return;
    const S = s.genetics,
      acts: Action[] = [];
    // one pollen pack per giant plot (a pack is used up on a successful set), else one lot of seed; all in one step,
    // because the winter bot begins the year as soon as the shopping is done
    const want = B.buy === "pollen" && has(s, "plot2", forYear(s)) ? 2 : 1;
    let have = S.offers.filter((o) => o.bought && o.kind === B.buy).length,
      cash = s.cash;
    // "the best pollen" weighs fresh blood: a line already in next spring's seed costs inbreeding and hybrid vigour
    const mother =
      B.buy === "pollen" && S.seeds.length
        ? (S.seeds.find((x) => x.id === S.plant[0]) || autoPick(s, [])).genome
        : null;
    const value = (o: GeneticsOffer) => {
      if (B.prefer === "pretty")
        return (rivalOf(o.line)?.beauty ?? 0.5) * 1e4 + (o.W || 0); // looks first, then weight
      if (!mother || o.kind !== "pollen") return o.W ?? 0;
      const ov = overlap(mother.anc, o.genome.anc),
        F = 0.5 * ov * (1 + (mother.F || 0) / 2);
      return (
        breedingWeight(o.W) *
        (1 - G.inbreeding * F) *
        (ov < G.hybridOverlap ? G.hybridVigour : 1)
      );
    };
    const pool = B.buy
      ? S.offers
          .filter((o) => o.kind === B.buy && !o.bought)
          .sort((a, b) => value(b) - value(a))
      : [];
    for (const o of pool) {
      if (have >= want) break;
      if (o.price > cash - (B.reserve ?? 300)) continue;
      acts.push({ type: "genetics/buy", id: o.id, plant: true });
      cash -= o.price;
      have++;
    }
    // the seeds you won't plant go to the Grange: the latest lot's best stay in the tin for the plots and a backup, and the
    // spares from the heaviest mothers sell (three a winter; a decent grower never leaves that money in the tin)
    if (B.sell && forYear(s) >= G.sales.fromYear && S.sold < G.sales.max) {
      const own = S.seeds
        .filter((x) => x.source === "own")
        .sort(
          (a, b) =>
            b.year - a.year || PLUMP[a.plump] - PLUMP[b.plump] || a.F - b.F,
        );
      const spare = own
        .slice(B.keep ?? 3)
        .filter((x) => x.mother.weight)
        .sort((a, b) => (b.mother.weight ?? 0) - (a.mother.weight ?? 0));
      for (const x of spare.slice(0, Math.min(B.sell, G.sales.max) - S.sold))
        acts.push({ type: "genetics/sell", id: x.id });
    }
    if (acts.length) return acts;
    if (B.pick === "first" && !S.plant[0]) {
      const own = S.seeds.filter(
        (x) => x.source === "own" && x.year === s.clock.year,
      );
      const first = own[0];
      if (first) acts.push({ type: "genetics/choose", id: first.id, plot: 1 });
    }
    return acts;
  },
} satisfies SimModule;
