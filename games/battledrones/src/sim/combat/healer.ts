import { BUILDINGS, COMBAT, TICK_RATE, UNITS } from "../balance";
import { repairUrgency } from "../goliath";
import { moveUnitToward } from "../movement";
import { isStunned } from "../stun";
import type { Unit, World } from "../types";
import { buildingCenter, distToBuilding } from "../world";
import { atan2, hypot } from "../fmath";

/** Menders: repair the most damaged friendly nearby. */
export function tickHealer(w: World, u: Unit, engaged: Set<number>): void {
  const stats = UNITS[u.kind];
  const reach =
    stats.range + COMBAT.acquireBonus + (u.order.type === "idle" ? 2.5 : 0);
  let best: {
    id: number;
    x: number;
    y: number;
    d: number;
    unit: boolean;
  } | null = null;
  let bestScore = Infinity;
  for (const o of w.units.values()) {
    if (o.faction !== u.faction || o.id === u.id || o.hp >= UNITS[o.kind].hp)
      continue;
    if (o.goliath && isStunned(w, o.id)) continue; // an EMP blocks repair on a Goliath while it lasts
    const d = hypot(o.x - u.x, o.y - u.y);
    if (d > reach) continue;
    // (a Goliath with a weapon down, or about to come back, comes first)
    const s =
      d + (o.hp / UNITS[o.kind].hp) * 3 - (o.goliath ? repairUrgency(o) : 0);
    if (s < bestScore) {
      bestScore = s;
      best = { id: o.id, x: o.x, y: o.y, d, unit: true };
    }
  }
  for (const b of w.buildings.values()) {
    if (b.faction !== u.faction || b.hp >= BUILDINGS[b.kind].hp) continue;
    const d = distToBuilding(b, u.x, u.y);
    if (d > reach) continue;
    const s = d + 2 + (b.hp / BUILDINGS[b.kind].hp) * 3;
    if (s < bestScore) {
      bestScore = s;
      const c = buildingCenter(b);
      best = { id: b.id, x: c.x, y: c.y, d, unit: false };
    }
  }
  if (!best) return;
  if (best.d > stats.range) {
    if (u.order.type === "idle") {
      moveUnitToward(w, u, best.x, best.y);
      engaged.add(u.id);
    }
    return;
  }
  engaged.add(u.id);
  u.aim = atan2(best.x - u.x, -(best.y - u.y));
  const amount = (stats.heal ?? 0) / TICK_RATE;
  if (best.unit) {
    const o = w.units.get(best.id)!;
    o.hp = Math.min(UNITS[o.kind].hp, o.hp + amount);
  } else {
    const b = w.buildings.get(best.id)!;
    b.hp = Math.min(BUILDINGS[b.kind].hp, b.hp + amount);
  }
  if (w.tick % 5 === 0)
    w.fx.push({
      type: "heal",
      x: u.x,
      y: u.y,
      tx: best.x,
      ty: best.y,
      sourceId: u.id,
      targetId: best.id,
    });
}
