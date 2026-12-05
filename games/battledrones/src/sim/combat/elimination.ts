import type { Faction, World } from "../types";
import { sidesOf } from "../sides";

/** Has this side been knocked out of a free-for-all? */
export const isOut = (w: World, f: Faction): boolean =>
  !!w.out?.some((o) => o.faction === f);

/** The sides still in the match (a duel's two until it is decided). */
export const sidesLeft = (w: World): Faction[] =>
  sidesOf(w).filter((f) => !isOut(w, f));

/**
 * Knock `f` out of a free-for-all (its HQ and every Goliath gone, or it
 * resigned): it goes down in `World.out`, its Uplinks fall neutral, and
 * everything it still has self-destructs (hp 0, no killer: no one's kill,
 * XP or ⚡). The wrecks are anyone's salvage. The next cleanupDeaths takes
 * the dead off the map; settleFreeForAll calls it at once.
 */
export function eliminate(w: World, f: Faction, by: Faction | null): void {
  if (isOut(w, f)) return;
  (w.out ??= []).push({ faction: f, tick: w.tick, by });
  w.fx.push({ type: "eliminated", faction: f, by, left: sidesLeft(w).length });
  for (const l of w.objectives.uplinks) {
    if (l.bar === f) {
      l.bar = null;
      l.progress = 0;
    }
    if (l.pushing === f) l.pushing = null;
    if (l.owner !== f) continue;
    l.owner = null;
    w.fx.push({
      type: "uplinkFlip",
      id: l.id,
      x: l.x,
      y: l.y,
      owner: null,
      prev: f,
      by: by ?? f,
    });
  }
  w.factions[f].pending = null;
  selfDestruct(w, f);
}

/** Everything `f` still has goes down: hp 0, nobody's kill. */
export function selfDestruct(w: World, f: Faction): boolean {
  let any = false;
  for (const u of w.units.values())
    if (u.faction === f) {
      u.hp = 0;
      u.lastAttackerId = null;
      any = true;
    }
  for (const b of w.buildings.values())
    if (b.faction === f) {
      b.hp = 0;
      b.lastAttackerId = null;
      any = true;
    }
  return any;
}
