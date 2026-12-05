import { BUILDINGS, COMBAT, TICK_RATE, UNITS } from "../balance";
import { GOLIATH_WEAPONS } from "../goliath";
import { IGNORE_TICKS, moveUnitToward } from "../movement";
import { isStunned } from "../stun";
import type { Building, Unit, World } from "../types";
import { buildingCenter } from "../world";
import type { Incident } from "./damage";
import { goliathWeapons } from "./goliath-weapons";
import { tickHealer } from "./healer";
import { retaliate } from "./retaliate";
import {
  canHit,
  crewing,
  distTo,
  engageable,
  findTarget,
  healerInRange,
  hidden,
  targetPosition,
} from "./targets";
import { fire, tickProjectiles } from "./weapons";

/**
 * Combat pass. Returns the set of unit ids that should NOT move this tick
 * because they are engaging (in range of their target) or healing.
 */
export function tickCombat(w: World): Set<number> {
  const engaged = new Set<number>();
  const incidents: Incident[] = [];

  // Menders on the field this tick (rarely more than a handful): auto-targeting switches to one in range
  const healers: Unit[] = [];
  for (const u of w.units.values()) if (UNITS[u.kind].heal) healers.push(u);

  for (const u of w.units.values()) tickUnit(w, u, healers, engaged, incidents);
  for (const b of w.buildings.values()) tickBuildingGun(w, b, incidents);

  tickProjectiles(w, incidents);
  retaliate(w, incidents);
  return engaged;
}

function tickUnit(
  w: World,
  u: Unit,
  healers: Unit[],
  engaged: Set<number>,
  incidents: Incident[],
): void {
  if (u.cooldown > 0) u.cooldown--;
  if (u.goliath)
    for (const k of GOLIATH_WEAPONS)
      if (u.goliath.weapons[k].cooldown > 0) u.goliath.weapons[k].cooldown--;
  if (isStunned(w, u.id)) {
    engaged.add(u.id); // EMP'd (powers.ts): no firing, healing or moving
    return;
  }
  const stats = UNITS[u.kind];
  // (veterans patch themselves up; a Goliath only takes a Mender's repair)
  if (u.rank >= 3 && !u.goliath && u.hp < stats.hp && w.tick % TICK_RATE === 0)
    u.hp = Math.min(stats.hp, u.hp + stats.hp * COMBAT.eliteRegen);
  if (u.goliath) {
    if (goliathWeapons(w, u, healers, incidents)) engaged.add(u.id);
    return;
  }
  if (stats.heal) {
    tickHealer(w, u, engaged);
    return;
  }
  if (stats.targets === "none") return;
  const targetId = chooseTarget(w, u, healers);
  if (targetId === null) return;
  const d = distTo(w, targetId, u.x, u.y);
  if (d <= stats.range && d >= (stats.minRange ?? 0)) {
    engaged.add(u.id);
    fire(w, { unit: u }, targetId, incidents);
  } else if (
    u.order.type === "idle" &&
    d > stats.range &&
    targetId === u.autoTargetId
  ) {
    closeTheGap(w, u, targetId);
    engaged.add(u.id);
  }
}

/** The ordered target while it is valid and reachable, else the auto-acquired one (null: none). */
function chooseTarget(w: World, u: Unit, healers: Unit[]): number | null {
  const stats = UNITS[u.kind];
  if (u.order.type === "attack") {
    const t = targetPosition(w, u.order.targetId);
    if (
      !t ||
      !canHit(stats.targets, t.domain) ||
      hidden(w, u.faction, u.order.targetId)
    ) {
      u.order = { type: "idle" }; // gone, out of reach, or vanished into the woods
    } else if (
      distTo(w, u.order.targetId, u.x, u.y) > stats.range &&
      !engageable(w, u, u.order.targetId)
    ) {
      u.order = { type: "idle" }; // across the water from us: stand down and fight what we can reach
    } else {
      return u.order.targetId;
    }
  }
  return autoTarget(w, u, healers);
}

/** Keep or pick the auto target while idle or attack-moving: a Mender in range comes first. */
function autoTarget(w: World, u: Unit, healers: Unit[]): number | null {
  const stats = UNITS[u.kind];
  const minRange = stats.minRange ?? 0;
  const acquire = stats.range + COMBAT.acquireBonus;
  if (u.autoTargetId !== null) {
    const d = distTo(w, u.autoTargetId, u.x, u.y);
    if (
      d > acquire + 0.5 ||
      d < minRange ||
      hidden(w, u.faction, u.autoTargetId)
    )
      u.autoTargetId = null;
    else if (d > stats.range && !engageable(w, u, u.autoTargetId))
      u.autoTargetId = null;
    else if (healers.length > 0) {
      const cur = w.units.get(u.autoTargetId);
      if (!cur || !UNITS[cur.kind].heal)
        u.autoTargetId =
          healerInRange(u, healers, stats.range, minRange) ?? u.autoTargetId;
    }
  }
  if (
    u.autoTargetId === null &&
    (u.order.type === "idle" || u.order.type === "attackMove")
  ) {
    const found = findTarget(
      w,
      u.faction,
      stats.targets,
      u.x,
      u.y,
      acquire,
      minRange,
      u,
    );
    u.autoTargetId = found?.id ?? null;
  }
  return u.autoTargetId;
}

/**
 * An idle unit closes the last short gap to something in acquire range (not a
 * squad holding an island relay: it keeps its post).
 */
function closeTheGap(w: World, u: Unit, targetId: number): void {
  const t = targetPosition(w, targetId);
  if (
    t &&
    !crewing(w, u) &&
    moveUnitToward(w, u, t.x, t.y) &&
    distTo(w, targetId, u.x, u.y) > UNITS[u.kind].range
  ) {
    // as close as the ground goes and still out of range: leave it, fight what we can reach
    u.ignore = { id: targetId, until: w.tick + IGNORE_TICKS };
    u.autoTargetId = null;
  }
}

function tickBuildingGun(w: World, b: Building, incidents: Incident[]): void {
  if (b.cooldown > 0) b.cooldown--;
  if (isStunned(w, b.id)) return; // EMP'd: guns offline
  const stats = BUILDINGS[b.kind];
  if (stats.targets === "none") return;
  const c = buildingCenter(b);
  const found = findTarget(
    w,
    b.faction,
    stats.targets,
    c.x,
    c.y,
    stats.range + stats.size / 2 - 0.5,
  );
  if (found) fire(w, { building: b }, found.id, incidents);
}
