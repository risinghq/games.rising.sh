import { COMBAT, UNITS } from "../balance";
import { isMulti, otherSide } from "../sides";
import type { Faction, Unit, World } from "../types";

/** XP needed for each rank, as a multiple of the unit's own cost. */
function rankFor(u: Unit): number {
  const cost = UNITS[u.kind].cost;
  let r = 0;
  for (const k of COMBAT.rankXp) if (u.xp >= k * cost) r++;
  return r;
}

/**
 * Credit a kill. In a duel the faction stat always goes to the victim's enemy
 * (every source of damage is hostile), even when the killer has since died or
 * is a building; in a free-for-all to the killer's side, when it is still on
 * the map to say whose it was. XP and the kill count go to the killing unit
 * if it was alive this tick (one that dies on the tick of its killing blow
 * keeps the kill).
 */
export function creditKill(
  w: World,
  victimFaction: Faction,
  killerId: number | null,
  victimCost: number,
  building: boolean,
): void {
  const by = isMulti(w) ? sideOfId(w, killerId) : otherSide(victimFaction);
  if (by && by !== victimFaction) {
    const stats = w.factions[by].stats;
    if (building) stats.buildingsKilled++;
    else stats.unitsKilled++;
  }
  if (killerId === null) return;
  const k = w.units.get(killerId);
  if (!k || k.faction === victimFaction) return;
  k.kills++;
  k.xp += victimCost;
  const r = rankFor(k);
  if (r > k.rank) {
    k.rank = r;
    if (k.hp > 0) w.fx.push({ type: "rankUp", id: k.id }); // (no fanfare for the fallen)
  }
}

/** The side of unit or building `id`, if it is on the map. */
function sideOfId(w: World, id: number | null): Faction | null {
  if (id === null) return null;
  return (w.units.get(id) ?? w.buildings.get(id))?.faction ?? null;
}

/** Killer id/kind if the last attacker is still alive this tick (a free-for-all: and whose it is, `by`). */
export function killerOf(
  w: World,
  id: number | null,
): {
  killerId: number | null;
  killerKind: Unit["kind"] | null;
  by?: Faction | null;
} {
  const k = killerOfId(w, id);
  return isMulti(w) ? { ...k, by: sideOfId(w, id) } : k;
}

function killerOfId(
  w: World,
  id: number | null,
): { killerId: number | null; killerKind: Unit["kind"] | null } {
  if (id === null) return { killerId: null, killerKind: null };
  const u = w.units.get(id);
  if (u) return { killerId: id, killerKind: u.kind };
  return w.buildings.has(id)
    ? { killerId: id, killerKind: null }
    : { killerId: null, killerKind: null };
}
