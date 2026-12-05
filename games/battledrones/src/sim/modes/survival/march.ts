import { TICK_RATE } from "../../balance";
import type { Unit, World } from "../../types";
import { dist } from "../../world";
import { SURVIVAL } from "./config";
import { objective, orderWaveUnit } from "./objectives";
import type { March, SurvivalState } from "../../survival-types";

/** Keep marching waves together; release them to fight near the base. */
export function tickMarches(w: World, s: SurvivalState): void {
  for (const id of s.members.keys()) if (!w.units.has(id)) s.members.delete(id);
  for (const m of s.marches) {
    const units: Unit[] = [];
    for (const [id, wave] of s.members)
      if (wave === m.wave) units.push(w.units.get(id)!);
    const queued = s.pending.some((p) => p.wave === m.wave);
    if (units.length === 0) {
      if (!queued) m.started = -1; // nothing left to lead
      continue;
    }
    // the objective is gone: aim at whatever is nearest the column instead
    if (!w.buildings.has(m.id) && !w.units.has(m.id)) {
      const cx = units.reduce((a, u) => a + u.x, 0) / units.length;
      const cy = units.reduce((a, u) => a + u.y, 0) / units.length;
      const obj = objective(w, s, m.theme, cx, cy);
      if (!obj) continue;
      m.id = obj.id;
      m.x = obj.x;
      m.y = obj.y;
    }
    const engaged = units.some(
      (u) =>
        u.autoTargetId !== null ||
        u.order.type === "attack" ||
        w.tick - u.damagedTick < 3 * TICK_RATE,
    );
    const arrived = units.some(
      (u) => dist(u.x, u.y, m.x, m.y) < SURVIVAL.releaseDist,
    );
    if (
      engaged ||
      arrived ||
      w.tick - m.started > SURVIVAL.marchTimeout * TICK_RATE
    ) {
      // release: every unit picks its own target from here
      for (const u of units)
        orderWaveUnit(u, objective(w, s, m.theme, u.x, u.y));
      m.started = -1;
      continue;
    }
    const site = s.sites[m.site];
    let rear = queued && site ? dist(site.x, site.y, m.x, m.y) : 0;
    for (const u of units) rear = Math.max(rear, dist(u.x, u.y, m.x, m.y));
    for (const u of units) {
      const ahead = dist(u.x, u.y, m.x, m.y) < rear - SURVIVAL.cohesion;
      if (ahead && u.order.type !== "idle") {
        u.order = { type: "idle" };
        u.path = null;
      } else if (!ahead && u.order.type === "idle") {
        u.order = { type: "attackMove", x: m.x, y: m.y };
        u.path = null;
      }
    }
  }
  s.marches = s.marches.filter((m) => m.started >= 0);
}

/** Is this unit still marching with its wave (not free to pick targets)? */
export function marching(s: SurvivalState, u: Unit): March | null {
  const wave = s.members.get(u.id);
  return wave === undefined
    ? null
    : (s.marches.find((m) => m.wave === wave) ?? null);
}
