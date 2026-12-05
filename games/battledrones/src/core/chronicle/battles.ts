import type { Faction, PerSide, PowerKind } from "../../sim/types";
import type { DeathRec } from "./records";

export interface Battle {
  t: number;
  tEnd: number;
  x: number;
  y: number;
  count: number;
  /** Deaths per side that lost any (at least two sides). */
  lost: PerSide<number>;
  /** The calldown that did the most of it (≥ 2 deaths): whose losses, to what, how many. */
  strike?: { victim: Faction; power: PowerKind; n: number } | null;
}

/**
 * The biggest battle: the most deaths inside a `window`-second span within
 * `radius` tiles of one spot (anchored on each death in turn). At least
 * `min` deaths with losses on both sides, else null.
 */
export function biggestBattle(
  deaths: DeathRec[],
  window = 20,
  radius = 10,
  min = 4,
): Battle | null {
  let best: Battle | null = null;
  let bestScore = 0;
  for (let i = 0; i < deaths.length; i++) {
    const a = deaths[i]!;
    const group = deaths.filter(
      (d) =>
        d.t >= a.t &&
        d.t <= a.t + window &&
        Math.hypot(d.x - a.x, d.y - a.y) <= radius,
    );
    if (group.length < min) continue;
    const lost: Partial<Record<Faction, number>> = {};
    for (const d of group) lost[d.faction] = (lost[d.faction] ?? 0) + 1;
    if (Object.keys(lost).length < 2) continue; // a massacre, not a battle
    // more deaths wins; value breaks ties (a mastodon brawl over a scout cull)
    const score = group.length * 10000 + group.reduce((v, d) => v + d.value, 0);
    if (score <= bestScore) continue;
    bestScore = score;
    best = {
      t: group[0]!.t,
      tEnd: group[group.length - 1]!.t,
      x: group.reduce((s, d) => s + d.x, 0) / group.length,
      y: group.reduce((s, d) => s + d.y, 0) / group.length,
      count: group.length,
      // (two sides at least lost some: in a duel, both)
      lost: lost as PerSide<number>,
      strike: topStrike(group),
    };
  }
  return best;
}

/** The calldown power with the most kills among these deaths (at least 2), by victim side. */
function topStrike(group: DeathRec[]): Battle["strike"] {
  const n = new Map<string, { victim: Faction; power: PowerKind; n: number }>();
  for (const d of group) {
    if (!d.power) continue;
    const k = `${d.faction}:${d.power}`;
    const e = n.get(k) ?? { victim: d.faction, power: d.power, n: 0 };
    e.n++;
    n.set(k, e);
  }
  let best: Battle["strike"] = null;
  for (const e of n.values()) if (e.n >= 2 && (!best || e.n > best.n)) best = e;
  return best;
}

/**
 * A calldown by `by` that killed at least 2 units (or 400 scrap) in the
 * `window` seconds up to `t` (plus a few after): the strike that swung it.
 */
export function swingStrike(
  deaths: DeathRec[],
  by: Faction,
  t: number,
  window = 20,
): PowerKind | null {
  const tally = new Map<
    number,
    { power: PowerKind; n: number; value: number }
  >();
  for (const d of deaths) {
    if (
      !d.power ||
      d.strike == null ||
      d.faction === by ||
      d.t < t - window ||
      d.t > t + 5
    )
      continue;
    const e = tally.get(d.strike) ?? { power: d.power, n: 0, value: 0 };
    e.n++;
    e.value += d.value;
    tally.set(d.strike, e);
  }
  let best: { power: PowerKind; n: number; value: number } | null = null;
  for (const e of tally.values())
    if ((e.n >= 2 || e.value >= 400) && (!best || e.value > best.value))
      best = e;
  return best?.power ?? null;
}
export const firstBlood = (deaths: DeathRec[]): DeathRec | null =>
  deaths.find((d) => d.unitKind !== null) ?? null;
