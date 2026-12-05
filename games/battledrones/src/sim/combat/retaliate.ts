import { COMBAT, UNITS } from "../balance";
import { canWalk } from "../goliath";
import type { World } from "../types";
import { buildingCenter } from "../world";
import { hypot } from "../fmath";
import type { Incident } from "./damage";
import { canHit, distTo, engageable, targetPosition } from "./targets";

/** Idle victims (and idle armed neighbours) turn on whoever shot them. */
export function retaliate(w: World, incidents: Incident[]): void {
  const seen = new Set<number>();
  for (const { victimId, attackerId } of incidents) {
    if (seen.has(victimId)) continue;
    seen.add(victimId);
    const attacker = targetPosition(w, attackerId);
    if (!attacker) continue;
    const victim = w.units.get(victimId) ?? null;
    const vb = victim ? null : (w.buildings.get(victimId) ?? null);
    const vx = victim ? victim.x : vb ? buildingCenter(vb).x : 0;
    const vy = victim ? victim.y : vb ? buildingCenter(vb).y : 0;
    const faction = victim?.faction ?? vb?.faction;
    for (const u of w.units.values()) {
      if (u.faction !== faction || u.order.type !== "idle") continue;
      if (u.goliath && !canWalk(u)) continue; // dug in (or on a lift): its guns answer on their own
      const stats = UNITS[u.kind];
      if (stats.targets === "none" || !canHit(stats.targets, attacker.domain))
        continue;
      const self = u.id === victimId;
      if (!self && hypot(u.x - vx, u.y - vy) > COMBAT.assistRadius) continue;
      if (hypot(u.x - attacker.x, u.y - attacker.y) > COMBAT.retaliateRange)
        continue;
      // already busy with a target in range? keep shooting that instead
      if (
        u.autoTargetId !== null &&
        distTo(w, u.autoTargetId, u.x, u.y) <= stats.range
      )
        continue;
      // a shooter across the water (shore artillery, a dropship's escort) can't be answered here
      if (
        hypot(u.x - attacker.x, u.y - attacker.y) > stats.range &&
        !engageable(w, u, attackerId)
      )
        continue;
      u.order = { type: "attack", targetId: attackerId };
      u.path = null;
    }
  }
}
