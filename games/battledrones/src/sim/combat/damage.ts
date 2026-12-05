import { DAMAGE_VS, INFANTRY, TERRAIN, UNITS } from "../balance";
import { isInfantry } from "../infantry";
import {
  Terrain,
  type ArmorClass,
  type Faction,
  type TargetDomain,
  type World,
} from "../types";
import { buildingCenter, distToBuilding, domainOf, terrainAt } from "../world";
import { hypot } from "../fmath";
import { canHit } from "./targets";

/**
 * Armor + cover multiplier for a hit of `dmgType` on entity `id`. Woods give
 * ground units cover; robot infantry use it best (INFANTRY.woodsCover).
 */
export function damageMult(
  w: World,
  id: number,
  dmgType: keyof typeof DAMAGE_VS,
): number {
  const u = w.units.get(id);
  let armor: ArmorClass = "structure";
  let cover = 1;
  if (u) {
    armor = UNITS[u.kind].armor;
    if (domainOf(u) === "ground") {
      const t = terrainAt(w, Math.floor(u.x), Math.floor(u.y));
      cover =
        t === Terrain.Forest && isInfantry(u.kind)
          ? INFANTRY.woodsCover
          : TERRAIN[t].cover;
    }
  }
  return DAMAGE_VS[dmgType][armor] * cover;
}

/** Record of who hit whom this tick, for retaliation. */
export interface Incident {
  victimId: number;
  attackerId: number;
}

export function applyDamage(
  w: World,
  id: number,
  damage: number,
  attackerId: number,
  incidents: Incident[],
): void {
  const u = w.units.get(id);
  if (u) {
    u.hp -= damage;
    u.damagedTick = w.tick;
    u.lastAttackerId = attackerId;
    incidents.push({ victimId: id, attackerId });
    w.fx.push({
      type: "hit",
      faction: u.faction,
      id,
      x: u.x,
      y: u.y,
      building: false,
      attackerId,
    });
    return;
  }
  const b = w.buildings.get(id);
  if (b) {
    b.hp -= damage;
    b.damagedTick = w.tick;
    b.lastAttackerId = attackerId;
    incidents.push({ victimId: id, attackerId });
    const c = buildingCenter(b);
    w.fx.push({
      type: "hit",
      faction: b.faction,
      id,
      x: c.x,
      y: c.y,
      building: true,
      attackerId,
    });
  }
}

/** Splash damage around a point to every enemy the weapon can hit. */
export function splash(
  w: World,
  faction: Faction,
  x: number,
  y: number,
  radius: number,
  damage: number,
  dmgType: keyof typeof DAMAGE_VS,
  targets: TargetDomain,
  attackerId: number,
  incidents: Incident[],
): void {
  for (const u of w.units.values()) {
    if (u.faction === faction || !canHit(targets, domainOf(u))) continue;
    const d = hypot(u.x - x, u.y - y);
    if (d > radius) continue;
    applyDamage(
      w,
      u.id,
      damage * (1 - 0.5 * (d / radius)) * damageMult(w, u.id, dmgType),
      attackerId,
      incidents,
    );
  }
  if (canHit(targets, "ground"))
    for (const b of w.buildings.values()) {
      if (b.faction === faction) continue;
      const d = distToBuilding(b, x, y);
      if (d > radius) continue;
      applyDamage(
        w,
        b.id,
        damage * (1 - 0.5 * (d / radius)) * damageMult(w, b.id, dmgType),
        attackerId,
        incidents,
      );
    }
}
