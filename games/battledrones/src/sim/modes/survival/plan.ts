import { UNITS } from "../../balance";
import { pow } from "../../fmath";
import { isInfantry } from "../../infantry";
import { worldRandom } from "../../rand";
import type { UnitKind, World } from "../../types";
import { SURVIVAL } from "./config";
import { BOSS_POOLS, POOLS, type Pool } from "./pools";
import { waveSite } from "./sites";
import { bossVariant, waveName, waveTheme } from "./themes";
import type { SurvivalDifficulty, WaveTheme } from "../../survival-types";

export function waveBudget(difficulty: SurvivalDifficulty, n: number): number {
  const base =
    SURVIVAL.budgetBase + SURVIVAL.budgetGrowth * pow(n, SURVIVAL.budgetExp);
  return Math.round(
    base *
      SURVIVAL.budgetMult[difficulty] *
      (n % 5 === 0 ? SURVIVAL.bossBudget : 1),
  );
}

/** Veterancy of wave n's units. */
export function waveRank(n: number): number {
  const base = SURVIVAL.rankFrom.filter((from) => n >= from).length;
  return Math.min(3, base + (n % 5 === 0 ? 1 : 0));
}

export interface WavePlan {
  wave: number;
  theme: WaveTheme;
  name: string;
  site: number;
  budget: number;
  rank: number;
  units: UnitKind[];
}

/** Fill `budget` from a weighted pool, deterministically, up to `maxUnits` units in all. */
function fill(
  w: World,
  n: number,
  pool: Pool,
  budget: number,
  units: UnitKind[],
  salt: string,
  maxUnits = SURVIVAL.maxWaveUnits,
): number {
  let left = budget;
  const spent = new Map<UnitKind, number>();
  for (const k of units) spent.set(k, (spent.get(k) ?? 0) + UNITS[k].cost);
  const count = (k: UnitKind) => units.filter((u) => u === k).length;
  for (let i = 0; units.length < maxUnits; i++) {
    const cands = pool.filter(
      (p) =>
        n >= (p.from ?? 1) &&
        UNITS[p.kind].cost <= left &&
        (p.maxShare === undefined ||
          (spent.get(p.kind) ?? 0) + UNITS[p.kind].cost <=
            p.maxShare * budget + 1) &&
        (p.maxCount === undefined ||
          count(p.kind) + 1 <= p.maxCount * maxUnits),
    );
    if (cands.length === 0) break;
    const total = cands.reduce((s, p) => s + p.weight, 0);
    let r = worldRandom(w, salt, n, i) * total;
    let pick = cands[cands.length - 1]!;
    for (const p of cands) {
      r -= p.weight;
      if (r < 0) {
        pick = p;
        break;
      }
    }
    units.push(pick.kind);
    spent.set(pick.kind, (spent.get(pick.kind) ?? 0) + UNITS[pick.kind].cost);
    left -= UNITS[pick.kind].cost;
  }
  return left;
}

/** Everything about wave n, as a pure function of the seed and difficulty. */
export function planWave(
  w: World,
  n: number,
  difficulty: SurvivalDifficulty = w.survival?.difficulty ?? "normal",
): WavePlan {
  const theme = waveTheme(w, n);
  const budget = waveBudget(difficulty, n);
  const units: UnitKind[] = [];
  if (theme === "boss") {
    const boss = BOSS_POOLS[bossVariant(w, n)]!;
    let core = budget * boss.share;
    do {
      units.push(boss.core);
      core -= UNITS[boss.core].cost;
    } while (core >= UNITS[boss.core].cost * 0.6);
    const left = budget - units.length * UNITS[boss.core].cost;
    fill(w, n, boss.escorts, left, units, "wave-boss");
  } else {
    // artillery always brings at least one gun
    if (theme === "artillery") units.push("mortar");
    const cap =
      theme === "swarm" ? SURVIVAL.swarmMaxUnits : SURVIVAL.maxWaveUnits;
    fill(
      w,
      n,
      POOLS[theme],
      budget - (theme === "artillery" ? UNITS.mortar.cost : 0),
      units,
      `wave-${theme}`,
      cap,
    );
  }
  // front-liners enter first (rifle and rocket squads among them), support last (Sniper Teams too)
  const order = (k: UnitKind) =>
    UNITS[k].armor === "heavy"
      ? 0
      : k !== "sniper" && (UNITS[k].targets === "ground" || isInfantry(k))
        ? 1
        : 2;
  units.sort((a, b) => order(a) - order(b));
  return {
    wave: n,
    theme,
    name: waveName(w, n),
    site: waveSite(w, n),
    budget,
    rank: waveRank(n),
    units,
  };
}
