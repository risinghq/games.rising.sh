import { type ArmorClass, type DamageType } from "../types";
import type { ArmedStats } from "./armed";

/** Damage multiplier by damage type (row) vs armor class (column). */
export const DAMAGE_VS: Record<DamageType, Record<ArmorClass, number>> = {
  kinetic: {
    light: 1.0,
    medium: 1.0,
    heavy: 0.6,
    structure: 0.65,
    infantry: 1.0,
  },
  cannon: {
    light: 0.8,
    medium: 1.0,
    heavy: 1.3,
    structure: 1.0,
    infantry: 0.4,
  },
  flak: {
    light: 1.25,
    medium: 1.0,
    heavy: 1.15,
    structure: 0.5,
    infantry: 1.25,
  },
  missile: {
    light: 1.15,
    medium: 1.0,
    heavy: 0.9,
    structure: 0.6,
    infantry: 0.7,
  },
  explosive: {
    light: 1.2,
    medium: 0.9,
    heavy: 0.85,
    structure: 1.35,
    infantry: 1.3,
  },
  laser: {
    light: 1.0,
    medium: 1.0,
    heavy: 1.55,
    structure: 0.8,
    infantry: 0.7,
  },
  // Sniper rail-rifles: deadly to robot infantry, next to useless against armour
  precision: {
    light: 0.6,
    medium: 0.4,
    heavy: 0.25,
    structure: 0.15,
    infantry: 3.0,
  },
};

export const COMBAT = {
  /** Default seconds between shots; damage per shot = dps * this. */
  shotInterval: 0.5,
  /** Auto-acquire radius = weapon range + this bonus. */
  acquireBonus: 1.5,
  /** Idle units retaliate against attackers up to this far away. */
  retaliateRange: 9,
  /** Idle allies this close to a victim join in its defence. */
  assistRadius: 5,
  /**
   * Auto-targeting reckons an enemy Mender this many tiles closer than it is,
   * and a unit that can hit one drops its current auto-target for a Mender
   * in weapon range: kill the healer first, or the fight never ends.
   */
  healerPriority: 2.5,
  /** XP (fraction of own cost in kills) needed for ranks 1, 2, 3. */
  rankXp: [1, 2.5, 5],
  /** Damage bonus per veterancy rank. */
  rankDamage: 0.15,
  /** HP/sec regenerated at rank 3 (fraction of max HP). */
  eliteRegen: 0.01,
};

/** Damage per shot for a weapon, before armor/veterancy. */
export const shotDamage = (s: ArmedStats): number =>
  s.dps * (s.shotInterval ?? COMBAT.shotInterval);

/**
 * Robot infantry and the Condor dropship (INFANTRY.md; infantry.ts,
 * transport.ts). Squads are single sim units drawn as several robots.
 */
export const INFANTRY = {
  /** Damage multiplier for a squad standing in Woods (vehicles get TERRAIN cover 0.7). */
  woodsCover: 0.5,
  /** A Sniper Team in Woods is only seen by enemies this close (tiles)… */
  concealRadius: 3,
  /** …until this many seconds after it fires. */
  concealAfterShot: 2,
  /** HP/s a moving Mastodon deals to an enemy squad it rolls over. */
  crushDps: 30,
  /** A Mastodon crushes squads whose centre is within its radius + this (tiles). */
  crushReach: 0.15,
  /** Uplink capture weight of a squad (vehicles count 1, aircraft 0.5). */
  captureWeight: 2,
  /** Seconds a squad takes to climb aboard once it is within `boardRange` of the Condor. */
  boardTime: 1,
  /** Horizontal distance (tiles) between squad and Condor that counts as adjacent. */
  boardRange: 1.2,
  /** Seconds a Condor hovers over the drop point before the squads are down. */
  unloadHover: 1.5,
  /** How far (tiles) a drop may snap to find a tile infantry can stand on (past that: the nearest anywhere). */
  dropSearch: 6,
  /** Squads set down (dropped or bailed out) keep their centre this far (tiles) from ground they can't stand on and the map's edge: their robots stand around it. */
  dropClear: 0.4,
  /** After a drop the Condor backs off this far (tiles) the way it came, off its squads' heads. */
  dropBackOff: 1.5,
  /** A Condor shot down over walkable ground: passengers bail out with at most this share of their max HP. */
  bailoutHp: 0.5,
};
