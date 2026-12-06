import {
  KIND,
  MOODS,
  NAME_ADJ,
  NAME_NOUN,
  OPENING,
  SEASON_MOODS,
  SPECIES,
} from "../data/index.js";
import { DIFF } from "./kinds/index.js";
import { lowestBoughY } from "./placement.js";
import { cloneTree, generateTree } from "../skeleton/index.js";
import type { Season } from "../types.js";
import { RNG, clamp, hashStr } from "../util.js";
import type { Diff, DiffCtx, Level, LevelNames, Side } from "./types.js";

/* ----- level construction ----- */
const SLOT_PLAN = [
  [1.1, 1.3, 1.5],
  [1.2, 1.5, 1.8],
  [1.2, 1.6, 1.9, 2.1],
  [1.3, 1.7, 2.0, 2.3],
  [1.3, 1.7, 2.0, 2.3, 2.6],
  [1.4, 1.8, 2.1, 2.4, 2.7],
  [1.5, 1.9, 2.2, 2.5, 2.8],
  [1.4, 1.8, 2.1, 2.4, 2.6, 2.8],
  [1.5, 1.9, 2.2, 2.4, 2.7, 2.9],
  [1.5, 1.9, 2.2, 2.4, 2.6, 2.8, 3.0],
];

interface Recipe {
  sp: string;
  season: Season;
  mood: string;
  seed: number;
}

function levelRecipe(no: number, runSeed: number): Recipe {
  const rng = new RNG(hashStr("recipe:" + runSeed + ":" + no));
  if (no <= OPENING.length) {
    const [sp, season, mood] = OPENING[no - 1]!;
    return { sp, season, mood, seed: rng.seed() };
  }
  const prev = no > 1 ? levelRecipe(no - 1, runSeed).sp : null;
  const keys = Object.keys(SPECIES).filter((k) => k !== prev);
  const sp = rng.pick(keys),
    season = rng.pick(SPECIES[sp].seasons),
    mood = rng.pick(SEASON_MOODS[season]);
  return { sp, season, mood, seed: rng.seed() };
}

const CAT_W: Record<string, number> = {
  wood: 1.45,
  leaf: 1.45,
  visitor: 1.0,
  human: 0.8,
  root: 0.85,
};
export function makeLevel(
  no: number,
  runSeed: number,
  guide: Record<string, number>,
  recent?: readonly string[],
): Level {
  let best: Level | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const L = makeLevelOnce(no, runSeed, guide, attempt, recent || []);
    if (!best || L.diffs.length > best.diffs.length) best = L;
    if (L.diffs.length >= L.planned) break;
  }
  return best!;
}
function makeLevelOnce(
  no: number,
  runSeed: number,
  guide: Record<string, number>,
  attempt: number,
  recent: readonly string[],
): Level {
  const rec = levelRecipe(no, runSeed);
  if (attempt) rec.seed = (rec.seed + Math.imul(attempt, 0x9e3779b1)) >>> 0;
  const rng = new RNG(rec.seed ^ 0x2545f491);
  const base = generateTree(rec.sp, rec.season, rec.seed);
  const A = base,
    B = cloneTree(base);
  const T0 = {
    leafy: base.leafy,
    bloom: base.bloom,
    fruits: base.fruits.slice(),
    H: base.H,
  };
  const ctx: DiffCtx = {
    A,
    B,
    T0,
    spec: base.spec,
    season: rec.season,
    mood: rec.mood,
    rng,
    H: base.H,
    crownR: base.crownR,
    cx: base.cx,
    cz: base.cz,
    used: [],
    touched: new Set(),
    decoA: [],
    decoB: [],
    front: true,
    easy: no <= 2,
    S: clamp(base.H / 9, 0.75, 1.25) * (no <= 2 ? 1.4 : no <= 5 ? 1.18 : 1.0),
    visTrunk: 0,
  };
  ctx.visTrunk = Math.min(lowestBoughY(ctx), base.trunkLen);
  const plan = SLOT_PLAN[Math.min(SLOT_PLAN.length - 1, no - 1)];
  const frontP = no <= 2 ? 1 : no <= 5 ? 0.8 : 0.62;
  const diffs: Diff[] = [],
    usedKinds = new Set<string>();
  plan.forEach((target, slot) => {
    let placed: Diff | null = null;
    for (let attempt = 0; attempt < 30 && !placed; attempt++) {
      ctx.front = rng.chance(frontP);
      // the first slot of most pairs is a change in the tree itself
      const woodFirst = slot === 0 && no >= 2 && attempt < 12;
      const kinds = Object.keys(DIFF).filter(
        (k) =>
          !usedKinds.has(k) &&
          DIFF[k].ok(ctx) &&
          (no > 2 || DIFF[k].d <= 1.75) &&
          (!woodFirst || KIND[k].cat === "wood" || KIND[k].cat === "leaf"),
      );
      const kind = rng.weighted(kinds, (k) => {
        const D = DIFF[k],
          dd = D.d - target;
        const novelty = guide && !guide[k] ? 2.0 : 1;
        const fresh = recent.includes(k) ? 0.3 : 1;
        return (
          Math.exp(-(dd * dd) / (2 * 0.55 * 0.55)) *
          (D.w ? D.w(ctx) : 1) *
          novelty *
          fresh *
          (CAT_W[KIND[k].cat] || 1)
        );
      });
      if (!kind) break;
      const side: Side = rng.chance(0.5) ? "A" : "B";
      const res = DIFF[kind].apply(ctx, side);
      if (res) {
        placed = Object.assign(res, {
          kind,
          side,
          found: false,
          letter: "",
          front: ctx.front,
        });
        usedKinds.add(kind);
        ctx.used.push({ p: res.anchor, r: res.radius, front: ctx.front });
      }
    }
    if (placed) diffs.push(placed);
  });
  const nameR = new RNG(rec.seed ^ 0x9e37);
  const M = MOODS[rec.mood],
    spec = SPECIES[rec.sp];
  const names: LevelNames = {
    latin: spec.genus + " " + nameR.pick(M.epithets),
    cultivar: nameR.pick(NAME_ADJ) + " " + nameR.pick(NAME_NOUN),
    common: M.adj + " " + spec.common,
    locality: M.locality,
    label: M.label,
  };
  return {
    no,
    ...rec,
    A,
    B,
    decoA: ctx.decoA,
    decoB: ctx.decoB,
    diffs,
    names,
    planned: plan.length,
  };
}
