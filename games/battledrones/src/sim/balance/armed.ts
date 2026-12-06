import { type DamageType, type TargetDomain, type WeaponFx } from "../types";

/** Weapon/armor fields shared by units and armed buildings. */
export interface ArmedStats {
  targets: TargetDomain;
  /** Sustained damage per second against a 1.0× armor match. */
  dps: number;
  range: number;
  /** Seconds between shots (damage per shot = dps × shotInterval). */
  shotInterval?: number;
  /** Can't fire at targets closer than this (artillery). */
  minRange?: number;
  /** Splash radius in tiles (full damage at centre, half at the edge). */
  splash?: number;
  /** If set, shots are simulated projectiles at this speed (tiles/s). */
  projectileSpeed?: number;
  dmgType?: DamageType;
  fx?: WeaponFx;
  /** Damage multiplier against aircraft (generalist weapons are weaker vs air). */
  airMult?: number;
}
