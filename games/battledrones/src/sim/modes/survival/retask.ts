import { UNITS } from "../../balance";
import type { World } from "../../types";
import { dist } from "../../world";
import { marching } from "./march";
import {
  nearestBuddy,
  nearestBuilding,
  nearestHarvester,
  objective,
  orderWaveUnit,
  sniperPrey,
  type Objective,
} from "./objectives";
import { isWaveUnit } from "./side";
import type { SurvivalState } from "../../survival-types";

/**
 * Idle wave units with nothing in reach pick the nearest thing to destroy.
 * Sniper Teams (once their wave is released) hunt units instead: they drop
 * a building for any defender in sight, and otherwise hang back with the
 * nearest squad or tank.
 */
export function retask(w: World, s: SurvivalState): void {
  for (const u of w.units.values()) {
    if (!isWaveUnit(s, u) || marching(s, u)) continue;
    if (u.kind === "sniper") {
      const busy = (id: number | null) => id !== null && w.units.has(id);
      if (
        busy(u.order.type === "attack" ? u.order.targetId : null) ||
        busy(u.autoTargetId)
      )
        continue;
      const prey = sniperPrey(w, s, u);
      if (prey) {
        orderWaveUnit(u, prey);
        continue;
      }
      if (u.order.type !== "idle" || u.autoTargetId !== null) continue;
      const { buddy, d } = nearestBuddy(w, u, true);
      if (buddy && d > 2.5)
        orderWaveUnit(u, {
          id: buddy.id,
          x: buddy.x,
          y: buddy.y,
          mobile: false,
        });
      else if (!buddy) orderWaveUnit(u, objective(w, s, "boss", u.x, u.y));
      continue;
    }
    if (u.order.type !== "idle" || u.autoTargetId !== null) continue;
    const st = UNITS[u.kind];
    let obj: Objective | null;
    if (st.targets === "air" || st.targets === "none") {
      // escorts (flak, raptors, menders) shadow the nearest ground-attacking ally
      const { buddy, d } = nearestBuddy(w, u, false);
      obj =
        buddy && d > 2.5
          ? { id: buddy.id, x: buddy.x, y: buddy.y, mobile: false }
          : buddy
            ? null
            : objective(w, s, "boss", u.x, u.y);
    } else {
      const h = nearestHarvester(w, s, u.x, u.y);
      const b = nearestBuilding(w, s, u.x, u.y);
      // a harvester close by is too tempting; otherwise the nearest structure
      obj =
        h && (!b || dist(h.x, h.y, u.x, u.y) < dist(b.x, b.y, u.x, u.y) + 4)
          ? h
          : b;
    }
    orderWaveUnit(u, obj);
  }
}
