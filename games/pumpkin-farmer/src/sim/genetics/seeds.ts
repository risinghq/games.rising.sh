// Names, seed lots and cards.
import { T } from "../tuning.js";
import { makeRng, gauss, type Rng } from "../rng.js";
import { hash32 } from "../util.js";
import { LINES } from "../story.js";
import type { State, Ctx } from "../types.js";
import type {
  GeneticsSeed,
  GiantFather,
  GiantPlant,
  Genome,
  Plump,
} from "../state.js";
import { COLOUR_NAMES, G, SHAPE_NAMES, commas } from "./ctx.js";
import { founderGenome } from "./founders.js";
import { grandpaGenome, phenotype, sizeSum } from "./genome.js";
import { cross } from "./inheritance.js";

// ------------------------------------------------------------ names, seeds and cards
export const grandpaName = (surname: string) =>
  `${commas(T.giant.tin.mother)} ${surname} (${T.giant.tin.year})`;
// "1,034 Okafor (1,147 Okafor × 950 Vance)"; "(self)" / "(open)" / "(sib)"; exhibition only "1,180 est. Okafor (DMG)"
export interface PedigreeIn {
  surname: string;
  weight: number | null;
  est: number | null;
  dmg: boolean;
  seedShort?: string;
  father?: { kind: string; name: string } | null;
}
export function pedigreeName({
  surname,
  weight,
  est,
  dmg,
  seedShort,
  father,
}: PedigreeIn) {
  const w = weight ?? 0;
  if (dmg || !(w > 0)) {
    const short = `${commas(est || w)} est. ${surname}`;
    return { short, name: `${short} (DMG)` };
  }
  const short = `${commas(w)} ${surname}`,
    k = father?.kind;
  const tail =
    k === "cross"
      ? ` (${seedShort || "?"} × ${father?.name})`
      : k === "self"
        ? " (self)"
        : k === "sib"
          ? " (sib)"
          : " (open)";
  return { short, name: short + tail };
}
export const newId = (s: State, p = "s") => `${p}${s.genetics.nextId++}`;
// A noisy read of the seed's size alleles: Plump / Average / Thin (correlation ~0.3 with sizeSum).
export function plumpHint(genome: Genome, rng: Rng): Plump {
  const P = G.plump,
    score = (sizeSum(genome) - P.centre) / P.scale + P.noise * gauss(rng);
  return score > P.cut ? "Plump" : score < -P.cut ? "Thin" : "Average";
}
export function seedOf(
  s: State,
  genome: Genome,
  rng: Rng,
  extra: Pick<GeneticsSeed, "name" | "short" | "source" | "mother" | "father">,
): GeneticsSeed {
  return {
    id: newId(s),
    year: s.clock.year,
    genome,
    F: genome.F,
    plump: plumpHint(genome, rng),
    ...extra,
  };
}
export function tinSeeds(s: State): GeneticsSeed[] {
  const name = grandpaName(s.meta.surname),
    short = name;
  const mother: GeneticsSeed["mother"] = {
    short: `${commas(T.giant.tin.mother)} ${s.meta.surname}`,
    seed: null,
    weight: T.giant.tin.mother,
    est: null,
    pct: null,
    colour: "O",
    shape: "round",
    stripe: false,
    dmg: false,
    name: "Grandpa's",
    year: 0,
  };
  return Array.from({ length: T.giant.tin.seeds }, (_, i): GeneticsSeed => ({
    id: newId(s),
    name,
    short,
    year: 0,
    source: "tin",
    genome: grandpaGenome(),
    F: G.grandpa.F,
    plump: "Average",
    mother,
    father: { kind: "open", name: "open", line: null },
    backup: i > 0,
  }));
}

// The seed lot of a giant (6 seeds). The mother is named by her official weight (g.result.W, recorded after the
// weigh-off) or, if she was damaged / never weighed, by her estimate with (DMG). Open seeds each have a Cove father.
export function makeSeedLot(
  s: State,
  g: GiantPlant,
  opts: { rng?: Rng; n?: number } = {},
): GeneticsSeed[] {
  const rng =
      opts.rng ??
      s.rng.genetics ??
      makeRng(hash32(s.seed, s.clock.year, "genetics")),
    n = opts.n ?? T.giant.lotSize,
    res = g.result,
    W = res?.W ?? 0;
  const dmg = !!(
    res?.exhibition ||
    res?.dq ||
    g.split === "blowout" ||
    !(W > 0)
  );
  const father: GiantFather = g.father ?? { kind: "open", name: "open" };
  const { short, name } = pedigreeName({
    surname: s.meta.surname,
    weight: res?.W ?? null,
    est: g.est || g.wc,
    dmg,
    seedShort: g.seed?.short,
    father,
  });
  const ph = phenotype(g.genome);
  const mother: GeneticsSeed["mother"] = {
    short,
    seed: g.seed?.short || null,
    weight: dmg ? null : Math.round(W),
    est: Math.round(g.est || g.wc || 0),
    pct: res?.pct ?? null,
    colour: ph.colour,
    shape: ph.shape,
    stripe: ph.stripe,
    dmg,
    name: g.name ?? "",
    year: s.clock.year,
  };
  const seeds: GeneticsSeed[] = [];
  for (let i = 0; i < n; i++) {
    const kind = ["self", "cross", "sib"].includes(father.kind)
      ? father.kind
      : "open";
    const dad =
      kind === "self"
        ? g.genome
        : kind === "open" || !father.genome
          ? founderGenome("cove", rng)
          : father.genome;
    const genome = cross(g.genome, dad, rng, kind);
    seeds.push(
      seedOf(s, genome, rng, {
        name,
        short,
        source: "own",
        mother,
        father: {
          kind,
          name: kind === "cross" ? father.name : kind,
          line: father.line || null,
        },
      }),
    );
  }
  return seeds;
}
// Halloween: scoop the carved giant's lot into the tin (once a year). A blowout before t = 60 gives none.
export function scoopSeeds(
  s: State,
  ctx: Ctx | undefined,
  g: GiantPlant | undefined,
) {
  const S = s.genetics;
  if (S.lotYear === s.clock.year)
    return S.seeds.filter((x) => x.source === "own" && x.year === s.clock.year);
  S.lotYear = s.clock.year;
  if (!g?.genome || g.setDay == null || (g.split === "blowout" && !g.seedsOk)) {
    ctx?.emit({ type: "genetics/lot", n: 0 });
    return [];
  }
  const seeds = makeSeedLot(s, g);
  S.seeds.push(...seeds);
  trim(s);
  ctx?.emit({ type: "genetics/lot", n: seeds.length, name: seeds[0]?.short });
  return seeds;
}
function trim(s: State) {
  const S = s.genetics,
    keep = 36;
  if (S.seeds.length <= keep) return;
  const chosen = new Set(S.plant),
    drop = S.seeds
      .filter((x) => x.source === "own" && !chosen.has(x.id))
      .sort((a, b) => a.year - b.year);
  while (S.seeds.length > keep) {
    const d = drop.shift();
    if (!d) break;
    S.seeds.splice(S.seeds.indexOf(d), 1);
  }
}
// Display data for a seed card (winter Seeds screen, the Giant notebook).
export function seedCard(seed: GeneticsSeed) {
  const m = seed.mother,
    f = seed.father;
  return {
    id: seed.id,
    title: seed.short,
    pedigree: seed.name,
    source: seed.source,
    year: seed.year,
    plump: seed.plump,
    mother: m.seed ? `${m.short}, from ${m.seed}` : m.short,
    motherName: m.name,
    weight: m.weight,
    est: m.est,
    dmg: !!m.dmg,
    weightText: m.dmg
      ? `est. ${commas(m.est ?? 0)} lb (damaged)`
      : m.weight
        ? `${commas(m.weight)} lb`
        : "",
    pct:
      m.pct == null
        ? null
        : `${m.pct >= 0 ? "+" : "−"}${Math.abs(m.pct * 100).toFixed(1)}% vs chart`,
    colour:
      (COLOUR_NAMES[m.colour] ?? m.colour) + (m.stripe ? ", striped" : ""),
    shape: SHAPE_NAMES[m.shape] ?? m.shape,
    father:
      f.kind === "open" || !f.kind
        ? "open"
        : f.kind === "self"
          ? "self"
          : f.kind === "sib"
            ? "sib"
            : f.name,
    inbred: seed.F >= G.inbredBadge ? LINES.genetics.inbred : null,
    F: seed.F,
  };
}
