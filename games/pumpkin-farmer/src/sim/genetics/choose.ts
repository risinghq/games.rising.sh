// Choosing next spring's seeds.
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { has } from "../economy.js";
import { LINES } from "../story.js";
import type { State } from "../types.js";
import type { GeneticsSeed, Plump } from "../state.js";
import { founderGenome } from "./founders.js";
import { colourOf, shapeOf } from "./genome.js";
import { seedOf } from "./seeds.js";

// ------------------------------------------------------------ choosing next spring's seeds
export const PLUMP: Record<Plump, number> = { Plump: 0, Average: 1, Thin: 2 };
// Best default: this year's own lot (plumpest, then least inbred), then Grange seeds (heaviest line), then the tin,
// then a seed Old Moss leaves on the porch (no dead ends).
export function autoPick(
  s: State,
  exclude: (string | null)[] = [],
): GeneticsSeed {
  const S = s.genetics,
    ex = new Set(exclude.filter(Boolean)),
    pool = S.seeds.filter((x) => !ex.has(x.id));
  const own = pool
    .filter((x) => x.source === "own")
    .sort(
      (a, b) => b.year - a.year || PLUMP[a.plump] - PLUMP[b.plump] || a.F - b.F,
    );
  const newest = own[0],
    latest = newest ? own.filter((x) => x.year === newest.year) : [];
  const bought = pool
    .filter((x) => x.source === "grange" || x.source === "mystery")
    .sort((a, b) => (b.mother.weight || 0) - (a.mother.weight || 0));
  return (
    latest[0] ||
    bought[0] ||
    pool.find((x) => x.source === "tin") ||
    own[0] ||
    pool[0] ||
    mossSeed(s)
  );
}
function mossSeed(s: State): GeneticsSeed {
  const r = makeRng(hash32(s.seed, s.clock.year, "moss-seed")),
    genome = founderGenome("cove", r);
  const seed = seedOf(s, genome, r, {
    name: LINES.genetics.mossSeed,
    short: LINES.genetics.mossSeed,
    source: "moss",
    mother: {
      short: LINES.genetics.mossSeed,
      seed: null,
      weight: null,
      est: null,
      pct: null,
      colour: colourOf(genome),
      shape: shapeOf(genome),
      stripe: false,
      dmg: false,
      name: "unknown",
      year: s.clock.year,
    },
    father: { kind: "open", name: "open", line: null },
  });
  s.genetics.seeds.push(seed);
  return seed;
}
// The seeds to start this spring: [plot 1, plot 2 | null], filled in by autoPick where the player chose nothing.
export function seedsForSpring(s: State): [GeneticsSeed, GeneticsSeed | null] {
  const S = s.genetics,
    find = (id: string | null | undefined) => S.seeds.find((x) => x.id === id);
  const a = find(S.plant[0]) || autoPick(s, [S.plant[1]]),
    second = find(S.plant[1]);
  const b = has(s, "plot2")
    ? second && S.plant[1] !== a.id
      ? second
      : autoPick(s, [a.id])
    : null;
  S.plant = [a.id, b?.id || null];
  return [a, b];
}
// Take a seed out of the tin (it is in the ground now). The backup for a failed germination is the next best seed.
export function takeSeed(s: State, id: string) {
  const S = s.genetics,
    i = S.seeds.findIndex((x) => x.id === id);
  return i >= 0 ? (S.seeds.splice(i, 1)[0] ?? null) : null;
}
