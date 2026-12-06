import { SPECIES } from "../data/index.js";
import type { Season, Species, Tree, TreeOptions } from "../types.js";
import { RNG, TAU, V3 } from "../util.js";
import { placeFruit } from "./fruit.js";
import { growBranch } from "./grow.js";
import { finalizeTree } from "./measure.js";

/* ============================================================
   Tree skeleton generation. A tree is a list of branches
   (spine points + radii), leaf cards, fruit. Everything that
   both twins share is computed here, before any mutation.
   ============================================================ */
function seasonHasLeaves(spec: Species, season: Season): boolean {
  if (season === "winter") return !!spec.evergreen;
  return true;
}

export function generateTree(
  specKey: string,
  season: Season,
  seed: number,
  opts: TreeOptions = {},
): Tree {
  const spec = SPECIES[specKey]!;
  const rng = new RNG(seed);
  const tr = spec.trunk;
  const trunkLen = rng.rr(tr.len) * (opts.heightScale || 1);
  const trunkRad = rng.rr(tr.radius) * (opts.girthScale || 1);
  const lean = rng.rr(tr.lean) + (opts.leanExtra || 0);
  const leanAz = opts.leanAz != null ? opts.leanAz : rng.range(0, TAU);
  const expLen = [trunkLen];
  for (let i = 0; i < spec.levels.length; i++)
    expLen.push(expLen[i]! * spec.levels[i]!.len * 0.8);
  const T: Tree = {
    specKey,
    spec,
    season,
    seed,
    branches: [],
    leaves: [],
    fruits: [],
    maxLevel: spec.levels.length,
    opts,
    trunkLen,
    trunkRad,
    leanAz,
    windBias: new V3(Math.sin(leanAz), 0, Math.cos(leanAz)),
    expLen,
    leafy: seasonHasLeaves(spec, season),
    canopyY: spec.canopyY ? rng.rr(spec.canopyY) * (opts.heightScale || 1) : 0,
    bloom:
      spec.blossom && spec.blossom.seasons.includes(season)
        ? spec.blossom
        : null,
    // Measured by finalizeTree once every branch exists.
    bounds: { min: new V3(), max: new V3() },
    H: 0,
    cx: 0,
    cz: 0,
    halfW: 0,
    crownC: new V3(),
    crownR: 0,
    crownRv: 0,
  };

  const dir = new V3(
    Math.sin(lean) * Math.sin(leanAz),
    Math.cos(lean),
    Math.sin(lean) * Math.cos(leanAz),
  ).normalize();
  growBranch(T, {
    level: 0,
    origin: new V3(0, -0.3, 0),
    dir,
    length: T.trunkLen,
    radius: T.trunkRad,
    parent: -1,
    attachT: 0,
    seed: rng.seed(),
    forkDepth: 0,
    t0: 0,
  });
  if (spec.fruit && spec.fruit.seasons.includes(season))
    placeFruit(T, spec.fruit, rng.seed());
  finalizeTree(T, rng.seed());
  return T;
}
