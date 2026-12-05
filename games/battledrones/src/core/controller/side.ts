import { goliathReachAt } from "../../sim/goliath";
import { isTransport } from "../../sim/infantry";
import { liftedBy } from "../../sim/lift";
import type { Faction, Unit, World } from "../../sim/types";
import { distToBuilding, domainOf } from "../../sim/world";

/**
 * The side this device commands, and the other one. Live bindings: every
 * importer reads the current value, so a sound duel's guest (or `?side=red`)
 * plays red with no other change. Set once with setLocalSide, before
 * `new GameScene`: the scene's presenters, its fog and the Controller's
 * squads copy the side when they are built.
 */
export let PLAYER: Faction = "blue";
export let ENEMY: Faction = "red";

/** Command `f` from now on (SOUND-DUEL.md "Playing red"); a page reload starts over as blue. */
export function setLocalSide(f: Faction): void {
  PLAYER = f;
  ENEMY = f === "blue" ? "red" : "blue";
}

/**
 * Is this one of the player's fighting units (⚔ Select army, 💤 Idle)? Not a
 * harvester, and not an unarmed Condor: it would outrun the army and park
 * alone in the enemy base.
 */
export const isArmyUnit = (u: Unit): boolean =>
  u.faction === PLAYER && u.kind !== "harvester" && !isTransport(u.kind);

/**
 * A Goliath dug in where it stands (digging in, or anchored): a move would
 * pack it up, so taps give it a rally point instead and the army marches
 * without it. One packing up isn't rooted: it takes a move and walks off
 * once it is free.
 */
export const isRooted = (u: Unit): boolean =>
  u.goliath?.mode === "anchoring" || u.goliath?.mode === "anchored";

/**
 * Can Goliath `u` fire on target `id` from where it stands (a weapon that can
 * hit it reaches it)? An anchored one is only told to attack what it can: it
 * would otherwise keep the order and walk off after the target once packed up.
 */
export function inReachFromHere(w: World, u: Unit, id: number): boolean {
  const b = w.buildings.get(id);
  if (b) return distToBuilding(b, u.x, u.y) <= goliathReachAt(u, "ground");
  const t = w.units.get(id);
  return (
    !!t && Math.hypot(t.x - u.x, t.y - u.y) <= goliathReachAt(u, domainOf(t))
  );
}

/** The lift a unit belongs to: the Goliath itself (hooked on or carried), or the Goliath its Condor is lifting. */
export const liftOf = (w: World, u: Unit): Unit | null =>
  u.goliath?.lift ? u : liftedBy(w, u);
