import type { UnitKind } from "../../types";
import type { RegularTheme } from "../../survival-types";

export type Pool = {
  kind: UnitKind;
  weight: number;
  from?: number;
  maxShare?: number;
  maxCount?: number;
}[];

/**
 * Weighted unit pools per theme; `from` = first wave a kind may appear in,
 * `maxShare` = most of the budget it may take, `maxCount` = most of the
 * wave's unit cap (for cheap themes that hit the cap long before the budget).
 */
export const POOLS: Record<RegularTheme, Pool> = {
  air: [
    { kind: "wasp", weight: 5 },
    { kind: "hornet", weight: 2, from: 4 },
    { kind: "raptor", weight: 1, from: 5, maxShare: 0.25 },
  ],
  armour: [
    { kind: "stinger", weight: 5 },
    { kind: "lancer", weight: 2, from: 3 },
    { kind: "mastodon", weight: 2, from: 4 },
  ],
  artillery: [
    { kind: "mortar", weight: 4, maxShare: 0.6 },
    { kind: "stinger", weight: 3 },
    { kind: "lancer", weight: 1, from: 6 },
    { kind: "flak-crawler", weight: 1, from: 7, maxShare: 0.2 },
  ],
  mixed: [
    { kind: "stinger", weight: 4 },
    { kind: "wasp", weight: 2, from: 2 },
    { kind: "flak-crawler", weight: 1, from: 3, maxShare: 0.2 },
    { kind: "lancer", weight: 1, from: 4 },
    { kind: "mortar", weight: 1, from: 6 },
    { kind: "raptor", weight: 1, from: 7, maxShare: 0.2 },
    { kind: "mender", weight: 1, from: 8, maxShare: 0.15 },
  ],
  // robot infantry: rifle squads with anti-armour rockets, marksmen from wave 6
  swarm: [
    { kind: "trooper", weight: 5 },
    { kind: "rocket-squad", weight: 2 },
    { kind: "sniper", weight: 1, from: 6, maxShare: 0.15, maxCount: 0.15 },
  ],
};

/**
 * Boss waves: a core of heavy hitters plus escorts, all one rank up. The
 * ground bosses bring infantry along: Rocket Squads walk with the Mastodons,
 * and the Elite Strike Force fields every arm.
 */
export const BOSS_POOLS: { core: UnitKind; share: number; escorts: Pool }[] = [
  {
    core: "mastodon",
    share: 0.55,
    escorts: [
      { kind: "stinger", weight: 3 },
      { kind: "lancer", weight: 2 },
      { kind: "flak-crawler", weight: 1, maxShare: 0.15 },
      { kind: "rocket-squad", weight: 1, maxShare: 0.15 },
    ],
  },
  {
    core: "hornet",
    share: 0.55,
    escorts: [
      { kind: "wasp", weight: 3 },
      { kind: "raptor", weight: 2, maxShare: 0.3 },
    ],
  },
  {
    core: "lancer",
    share: 0.3,
    escorts: POOLS.mixed.concat([
      { kind: "mastodon", weight: 2 },
      { kind: "hornet", weight: 1 },
      { kind: "trooper", weight: 1, maxShare: 0.15 },
      { kind: "rocket-squad", weight: 1, maxShare: 0.15 },
    ]),
  },
];
