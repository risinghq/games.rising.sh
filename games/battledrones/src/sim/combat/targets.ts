import { BUILDINGS, COMBAT, OBJECTIVES, UNITS } from "../balance";
import { concealedFrom, isInfantry } from "../infantry";
import type { Domain, Faction, TargetDomain, Unit, World } from "../types";
import {
  buildingCenter,
  canGetWithin,
  distToBuilding,
  domainOf,
  moveClassOf,
} from "../world";
import { hypot } from "../fmath";

export const canHit = (targets: TargetDomain, domain: Domain): boolean =>
  targets === "both" || targets === domain;

export interface TargetRef {
  id: number;
  x: number;
  y: number;
  dist: number;
}

/**
 * Best valid enemy (unit or building) within `radius` of (x, y): nearest,
 * with Menders preferred over everything (COMBAT.healerPriority), and armed
 * units over unarmed ones and buildings. A Sniper Team concealed from
 * `faction` in Woods (infantry.ts) is never picked.
 */
export function findTarget(
  w: World,
  faction: Faction,
  targets: TargetDomain,
  x: number,
  y: number,
  radius: number,
  minRange = 0,
  shooter?: Unit,
): TargetRef | null {
  if (targets === "none") return null;
  let best: TargetRef | null = null;
  let bestScore = Infinity;
  const range = shooter ? UNITS[shooter.kind].range : Infinity;
  for (const u of w.units.values()) {
    if (u.faction === faction || !canHit(targets, domainOf(u))) continue;
    const d = hypot(u.x - x, u.y - y);
    if (d > radius || d < minRange) continue;
    if (concealedFrom(w, faction, u)) continue;
    // out of range and out of reach (over the sea, on an island): not ours to chase
    if (
      shooter &&
      d > range &&
      (ignoring(w, shooter, u.id) || !engageable(w, shooter, u.id))
    )
      continue;
    const st = UNITS[u.kind];
    const s =
      d + (st.heal ? -COMBAT.healerPriority : st.targets === "none" ? 1.5 : 0);
    if (s < bestScore) {
      bestScore = s;
      best = { id: u.id, x: u.x, y: u.y, dist: d };
    }
  }
  // buildings are ground targets
  if (canHit(targets, "ground"))
    for (const b of w.buildings.values()) {
      if (b.faction === faction) continue;
      const d = distToBuilding(b, x, y);
      if (d > radius || d < minRange) continue;
      const s = d + (BUILDINGS[b.kind].targets === "none" ? 3 : 1);
      if (s < bestScore) {
        bestScore = s;
        const c = buildingCenter(b);
        best = { id: b.id, x: c.x, y: c.y, dist: d };
      }
    }
  return best;
}

/**
 * Can unit `u` get within weapon range of target `id` at all? Aircraft always
 * can; a tank or squad can't reach a squad on an island, or a dropship
 * hovering out over the sea, so it must not lock onto one (it would sit at
 * the shore with a dead order, deaf to enemies landing next to it).
 */
export function engageable(
  w: World,
  u: Unit,
  id: number,
  range = UNITS[u.kind].range,
): boolean {
  const t = targetPosition(w, id);
  if (!t) return false;
  const b = w.buildings.get(id);
  if (b)
    return canGetWithin(
      w,
      moveClassOf(u.kind),
      u.x,
      u.y,
      t.x,
      t.y,
      range,
      (px, py) => distToBuilding(b, px, py),
      BUILDINGS[b.kind].size,
    );
  return canGetWithin(w, moveClassOf(u.kind), u.x, u.y, t.x, t.y, range);
}
/** Is `u` leaving target `id` alone for now (it found it couldn't get in range: Unit.ignore)? */
const ignoring = (w: World, u: Unit, id: number): boolean =>
  !!u.ignore && u.ignore.id === id && w.tick < u.ignore.until;
/**
 * An idle squad crewing an island relay its side holds (or is taking): it
 * holds its post and fires from there, never chasing out of the ring after a
 * target (a Scout hovering offshore would otherwise lure it off, and an empty
 * island relay pays nothing).
 */
export function crewing(w: World, u: Unit): boolean {
  if (!isInfantry(u.kind)) return false;
  const r = OBJECTIVES.uplink.radius;
  for (const l of w.objectives.uplinks)
    if (
      l.infantryOnly &&
      (l.owner === u.faction || l.pushing === u.faction) &&
      hypot(u.x - l.x, u.y - l.y) <= r
    )
      return true;
  return false;
}
export function targetPosition(
  w: World,
  id: number,
): { x: number; y: number; domain: Domain } | null {
  const u = w.units.get(id);
  if (u) return { x: u.x, y: u.y, domain: domainOf(u) };
  const b = w.buildings.get(id);
  if (b) {
    const c = buildingCenter(b);
    return { x: c.x, y: c.y, domain: "ground" };
  }
  return null;
}

/** Distance from (x, y) to a target: footprint edge for buildings. */
export function distTo(w: World, id: number, x: number, y: number): number {
  const b = w.buildings.get(id);
  if (b) return distToBuilding(b, x, y);
  const u = w.units.get(id);
  return u ? hypot(u.x - x, u.y - y) : Infinity;
}
/** The nearest enemy Mender `u` can hit right now (within weapon range), if any. */
export function healerInRange(
  u: Unit,
  healers: Unit[],
  range: number,
  minRange: number,
): number | null {
  const targets = UNITS[u.kind].targets;
  let best: number | null = null;
  let bestD = range;
  for (const h of healers) {
    if (h.faction === u.faction || !canHit(targets, domainOf(h))) continue;
    const d = hypot(h.x - u.x, h.y - u.y);
    if (d <= bestD && d >= minRange) {
      bestD = d;
      best = h.id;
    }
  }
  return best;
}

/** Is unit `id` an enemy Sniper Team hidden from `faction` in Woods? (Buildings never are.) */
export function hidden(w: World, faction: Faction, id: number): boolean {
  const u = w.units.get(id);
  return !!u && concealedFrom(w, faction, u);
}
