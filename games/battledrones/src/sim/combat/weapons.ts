import {
  BUILDINGS,
  COMBAT,
  TICK_RATE,
  UNITS,
  shotDamage,
  type ArmedStats,
} from "../balance";
import { squadFirepower } from "../infantry";
import { rulesOf } from "../rules";
import type { Building, Unit, World } from "../types";
import { buildingCenter, domainOf } from "../world";
import { atan2, hypot } from "../fmath";
import { applyDamage, damageMult, splash, type Incident } from "./damage";
import { targetPosition } from "./targets";

export type Attacker = { unit: Unit } | { building: Building };

/**
 * One weapon system of a multi-weapon unit (a Goliath's, goliath.ts): its
 * stats and its own clock. The shooter's torso is aimed by the caller.
 */
export interface WeaponMount {
  stats: ArmedStats;
  state: { cooldown: number; firedTick: number };
}

export function fire(
  w: World,
  attacker: Attacker,
  targetId: number,
  incidents: Incident[],
  mount?: WeaponMount,
): void {
  const isUnit = "unit" in attacker;
  const holder = isUnit ? attacker.unit : attacker.building;
  const clock = mount?.state ?? holder;
  if (clock.cooldown > 0) return;
  const stats: ArmedStats =
    mount?.stats ??
    (isUnit ? UNITS[attacker.unit.kind] : BUILDINGS[attacker.building.kind]);
  const src = isUnit
    ? { x: attacker.unit.x, y: attacker.unit.y }
    : buildingCenter(attacker.building);
  const t = targetPosition(w, targetId);
  if (!t) return;
  const interval = stats.shotInterval ?? COMBAT.shotInterval;
  clock.cooldown = Math.max(1, Math.round(interval * TICK_RATE));
  const angle = atan2(t.x - src.x, -(t.y - src.y));
  holder.firedTick = w.tick;
  clock.firedTick = w.tick;
  if (mount) {
    // (the caller turns a Goliath's torso)
  } else if (isUnit) {
    const u = attacker.unit;
    u.aim = angle;
    if (!UNITS[u.kind].turret) u.facing = angle;
  } else {
    attacker.building.facing = angle;
  }
  const rank = isUnit ? attacker.unit.rank : 0;
  // a squad hits as hard as the robots it still has standing (infantry.ts)
  const squad = isUnit ? squadFirepower(attacker.unit) : 1;
  const damage =
    shotDamage(stats) *
    (1 + rank * COMBAT.rankDamage) *
    rulesOf(w).dmgMult *
    squad;
  const dmgType = stats.dmgType ?? "kinetic";
  const fromAir = isUnit && domainOf(attacker.unit) === "air";
  const vsAir = t.domain === "air" ? (stats.airMult ?? 1) : 1;
  const fx = stats.fx ?? "cannon";
  w.fx.push({
    type: "shot",
    fx,
    x: src.x,
    y: src.y,
    tx: t.x,
    ty: t.y,
    fromAir,
    air: t.domain === "air",
    sourceId: holder.id,
  });
  if (stats.projectileSpeed) {
    // slow simulated shell/bomb aimed at where the target is NOW (dodgeable)
    w.projectiles.push({
      id: w.nextId++,
      faction: holder.faction,
      fx,
      sx: src.x,
      sy: src.y,
      x: src.x,
      y: src.y,
      tx: t.x,
      ty: t.y,
      speed: stats.projectileSpeed / TICK_RATE,
      damage,
      splash: stats.splash ?? 0.6,
      dmgType,
      targets: stats.targets,
      sourceId: holder.id,
      fromAir,
    });
    return;
  }
  if (stats.splash) {
    splash(
      w,
      holder.faction,
      t.x,
      t.y,
      stats.splash,
      damage,
      dmgType,
      stats.targets,
      holder.id,
      incidents,
    );
    return;
  }
  applyDamage(
    w,
    targetId,
    damage * vsAir * damageMult(w, targetId, dmgType),
    holder.id,
    incidents,
  );
}

/** Advance in-flight projectiles; detonate on arrival. */
export function tickProjectiles(w: World, incidents: Incident[]): void {
  const keep = [];
  for (const p of w.projectiles) {
    const d = hypot(p.tx - p.x, p.ty - p.y);
    if (d > p.speed) {
      p.x += ((p.tx - p.x) / d) * p.speed;
      p.y += ((p.ty - p.y) / d) * p.speed;
      keep.push(p);
      continue;
    }
    splash(
      w,
      p.faction,
      p.tx,
      p.ty,
      p.splash,
      p.damage,
      p.dmgType,
      p.targets,
      p.sourceId,
      incidents,
    );
    w.fx.push({
      type: "explosion",
      x: p.tx,
      y: p.ty,
      size: p.splash,
      air: false,
      kind: "impact",
    });
  }
  w.projectiles = keep;
}
