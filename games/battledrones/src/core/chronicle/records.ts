import type {
  BuildingKind,
  Faction,
  PerSide,
  PowerKind,
  UnitKind,
} from "../../sim/types";

/** Sample every 5 s of game time. */
export const SAMPLE_TICKS = 50;

export interface Sample {
  /** Game seconds. */
  t: number;
  /** Σ cost × hp/maxHp of each side's non-harvester units. */
  army: PerSide<number>;
  /** Scrap in the bank. */
  bank: PerSide<number>;
  harvesters: PerSide<number>;
}

export interface DeathRec {
  t: number;
  x: number;
  y: number;
  /** The victim's side. */
  faction: Faction;
  unitKind: UnitKind | null;
  buildingKind: BuildingKind | null;
  value: number;
  killerKind: UnitKind | null;
  /** Killed by a building (turret, SAM, HQ gun) rather than a unit. */
  byBuilding: boolean;
  /** Killed by a commander calldown (then not `byBuilding`), and which one (calldown id). */
  power?: PowerKind | null;
  strike?: number | null;
  /** The killer's side (a duel's: the other side; a free-for-all's when it was known). */
  by?: Faction | null;
}

/** A commander calldown and what it did (both sides; full information). */
export interface StrikeRec {
  id: number;
  /** Game seconds when it was called. */
  t: number;
  faction: Faction;
  power: PowerKind;
  x: number;
  y: number;
  /** The target side's units under the reticle when it was called (what there was to dodge). */
  exposed: number;
  /** Units and buildings it hit when it landed (summed over a Barrage's shells; an EMP: what it froze). */
  hits: number;
  /** What it destroyed: units, buildings, their scrap value. */
  units: number;
  buildings: number;
  value: number;
}

export interface HeroRec {
  id: number;
  faction: Faction;
  kind: UnitKind;
  kills: number;
  rank: number;
  alive: boolean;
  /** Game seconds at death, or null if it survived. */
  diedAt: number | null;
}

/**
 * A story beat: first blood, the biggest battle, the turning point (or the
 * moment one side pulled away), the first Goliath to walk off a Gantry, an
 * HQ that fell while its Goliath fought on (GOLIATH.md: the match goes on),
 * and Robot Love's ending, two Goliaths falling in love (a draw).
 */
export type MomentKind =
  | "first-blood"
  | "battle"
  | "turn"
  | "lead"
  | "goliath"
  | "hq"
  | "love";

export interface Moment {
  kind: MomentKind;
  /** Game seconds. */
  t: number;
  title: string;
  text: string;
  /** Who the moment favours from the reader's point of view (colours the row). */
  tone: "good" | "bad" | "neutral";
}

/** Where on the map something happened, in words. */
export interface MapRefs {
  width: number;
  height: number;
  hq: Partial<Record<Faction, { x: number; y: number }>>;
}
