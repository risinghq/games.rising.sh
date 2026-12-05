import { TICK_RATE, UNITS } from "../../balance";
import type {
  Building,
  Domain,
  TargetDomain,
  Unit,
  UnitKind,
  World,
} from "../../types";
import { dist } from "../../world";
import type { AiState } from "./strategy";

export const RETREAT_ARMY_VALUE = 350;
/**
 * Share of the assault threshold that must gather at the staging point
 * before a wave launches: big waves, and a lull while the next one gathers
 * (at 0.6 waves trickled out every 500–1,200 scrap, fighting never paused,
 * and the side ahead at 4:00 won 87–90%).
 */
export const WAVE_LAUNCH = 0.75;
/** No raids before this: an opener's starting units guard home while both sides settle in. */
export const OPENING_GRACE = 45 * TICK_RATE;
/** Enemy army value at the HQ that, if it outguns the home guard, recalls everyone. */
export const HOME_ALARM_VALUE = 400;
/** Visible armed enemies this close to our buildings/harvesters are threats. */
export const DEFENSE_RADIUS = 11;
export const GUARD_RADIUS = 5;
export const STAGE_RADIUS = 6;
/** The army (the Condor is transport, not a combat unit: ai/condor.ts flies it). */
export const COMBAT_KINDS: UnitKind[] = [
  "stinger",
  "flak-crawler",
  "mortar",
  "mastodon",
  "lancer",
  "wasp",
  "raptor",
  "hornet",
  "mender",
  "trooper",
  "rocket-squad",
  "sniper",
];

export const INFANTRY_KINDS: UnitKind[] = ["trooper", "rocket-squad", "sniper"];

export const mirror = (w: World, x: number, y: number) => ({
  x: w.width - x,
  y: w.height - y,
});

/** Ids of units an earlier step of this pass has already ordered. */
export type Claimed = Set<number>;

/** Units with no order, not yet claimed by an earlier step of this pass. */
export const idleArmy = (army: Unit[], used: Claimed): Unit[] =>
  army.filter((u) => u.order.type === "idle" && !used.has(u.id));

export const canHitDomain = (targets: TargetDomain, domain: Domain): boolean =>
  targets === "both" || targets === domain;

export const value = (units: Unit[]) =>
  units.reduce((v, u) => v + UNITS[u.kind].cost, 0);

export function rand(s: AiState): number {
  s.rng = (s.rng * 1103515245 + 12345) & 0x7fffffff;
  return s.rng / 0x7fffffff;
}

export const fabCount = (bs: Building[]) =>
  bs.filter((b) => b.kind === "fab-plant").length;

/** A point `d` tiles from `from` toward the enemy HQ (or the map mirror). */
export function towardEnemy(
  w: World,
  from: { x: number; y: number },
  d: number,
  to?: { x: number; y: number },
) {
  const target = to ?? mirror(w, from.x, from.y);
  const len = Math.max(1, dist(from.x, from.y, target.x, target.y));
  return {
    x: from.x + ((target.x - from.x) / len) * d,
    y: from.y + ((target.y - from.y) / len) * d,
  };
}
