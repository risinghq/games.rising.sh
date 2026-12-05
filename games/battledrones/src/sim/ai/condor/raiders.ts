import { BUILDINGS } from "../../balance";
import { knownBuildings } from "../../fog";
import type { Command, Faction, World } from "../../types";
import { dist } from "../../world";
import { seenEnemies } from "../intel";
import type { CondorContext } from "./context";
import type { CondorMemo } from "./memo";
import { CONDOR_AI } from "./tuning";

/**
 * Dropped squads work the harvester line: a harvester they can see close by
 * gets shot (a short chase, not into the base), else a known Depot close by,
 * else they hold the field the harvesters come back to (attack-moving onto
 * it, so they fight whatever turns up). They rejoin the army when the raid
 * time is up.
 */
export function planRaiders(
  w: World,
  faction: Faction,
  m: CondorMemo,
  ctx: CondorContext,
  cmds: Command[],
): void {
  if (m.raiders.length === 0) return;
  m.raiders = m.raiders.filter((id) => w.units.has(id));
  if (w.tick >= m.raidUntil) {
    m.raiders = []; // back to the army
    return;
  }
  const idle = m.raiders
    .map((id) => w.units.get(id)!)
    .filter((u) => u.order.type === "idle" && u.autoTargetId === null);
  if (idle.length === 0) return;
  const cx = idle.reduce((a, u) => a + u.x, 0) / idle.length;
  const cy = idle.reduce((a, u) => a + u.y, 0) / idle.length;
  const ids = idle.map((u) => u.id);
  let best: { id: number; d: number } | null = null;
  for (const e of seenEnemies(w, faction)) {
    if (e.kind !== "harvester") continue;
    const d = dist(e.x, e.y, cx, cy);
    if (d <= CONDOR_AI.chase && (!best || d < best.d)) best = { id: e.id, d };
  }
  if (best) {
    for (const id of ids) ctx.used.add(id);
    cmds.push({ type: "attack", faction, unitIds: ids, targetId: best.id });
    return;
  }
  let depot: { x: number; y: number; d: number } | null = null;
  for (const kb of knownBuildings(w, faction)) {
    if (kb.kind !== "depot") continue;
    const size = BUILDINGS[kb.kind].size;
    const d = dist(kb.tx + size / 2, kb.ty + size / 2, cx, cy);
    if (d <= CONDOR_AI.chase && (!depot || d < depot.d))
      depot = { x: kb.tx + size / 2, y: kb.ty + size / 2, d };
  }
  const goal = depot ?? m.field;
  if (!goal || dist(goal.x, goal.y, cx, cy) <= 2) return; // holding the field: wait for the harvesters
  for (const id of ids) ctx.used.add(id);
  cmds.push({
    type: "attackMove",
    faction,
    unitIds: ids,
    x: goal.x,
    y: goal.y,
  });
}
