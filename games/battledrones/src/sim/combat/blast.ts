import type { DAMAGE_VS } from "../balance";
import type { Faction, TargetDomain, World } from "../types";
import { applyDamage, splash, type Incident } from "./damage";
import { retaliate } from "./retaliate";

/**
 * Splash damage from outside the weapon loop (commander calldowns): the same
 * falloff, armour and kill credit as a shell from `attackerId`. Returns how
 * many enemies it hit.
 */
export function areaBlast(
  w: World,
  faction: Faction,
  x: number,
  y: number,
  radius: number,
  damage: number,
  dmgType: keyof typeof DAMAGE_VS,
  targets: TargetDomain,
  attackerId: number,
): number {
  const incidents: Incident[] = [];
  splash(
    w,
    faction,
    x,
    y,
    radius,
    damage,
    dmgType,
    targets,
    attackerId,
    incidents,
  );
  retaliate(w, incidents);
  return incidents.length;
}

/** Raw damage to listed entities (the Sky Hammer), with the usual hit events and kill credit. */
export function strikeDamage(
  w: World,
  hits: { id: number; damage: number }[],
  attackerId: number,
): void {
  const incidents: Incident[] = [];
  for (const h of hits) applyDamage(w, h.id, h.damage, attackerId, incidents);
  retaliate(w, incidents);
}
