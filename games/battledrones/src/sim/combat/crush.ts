import { INFANTRY, TICK_RATE, UNITS } from "../balance";
import { hypot } from "../fmath";
import { isInfantry } from "../infantry";
import type { Unit, UnitKind, World } from "../types";
import { strikeDamage } from "./blast";

/** Can this kind crush infantry by driving over it? (The Mastodon.) */
export const crushes = (kind: UnitKind): boolean => kind === "mastodon";

/** Ticks between `crush` FxEvents for one victim while a Mastodon keeps rolling over it. */
const CRUSH_FX_EVERY = 5;

/**
 * Crushing (movement.ts calls this after movement, with the Mastodons that
 * actually drove this tick): each deals INFANTRY.crushDps per second to
 * every ENEMY squad whose centre is within its radius + INFANTRY.crushReach,
 * credited to the Mastodon (kills, XP, retaliation) with the usual `hit`
 * events, plus a `crush` FxEvent on first contact and every few ticks after.
 * A Mastodon standing still crushes nothing; friendly squads step aside
 * (separation) and are never hurt.
 */
export function tickCrush(w: World, moved: readonly Unit[]): void {
  const damage = INFANTRY.crushDps / TICK_RATE;
  for (const t of moved) {
    if (t.hp <= 0 || !crushes(t.kind)) continue;
    const reach = UNITS[t.kind].radius + INFANTRY.crushReach;
    const hits: { id: number; damage: number }[] = [];
    for (const v of w.units.values()) {
      if (v.faction === t.faction || v.hp <= 0 || !isInfantry(v.kind)) continue;
      const dx = v.x - t.x;
      const dy = v.y - t.y;
      if (dx > reach || dx < -reach || dy > reach || dy < -reach || hypot(dx, dy) > reach) continue;
      // first contact (not under this Mastodon last tick), then every few ticks
      const rolling = v.lastAttackerId === t.id && v.damagedTick >= w.tick - 1;
      if (!rolling || w.tick % CRUSH_FX_EVERY === 0)
        w.fx.push({ type: "crush", faction: v.faction, id: v.id, attackerId: t.id, x: v.x, y: v.y });
      hits.push({ id: v.id, damage });
    }
    if (hits.length > 0) strikeDamage(w, hits, t.id);
  }
}
