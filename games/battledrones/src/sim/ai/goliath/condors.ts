// Condors for a lift.
import { canCarry } from "../../lift";
import { isLoaded } from "../../transport";
import { type Faction, type Unit, type World } from "../../types";
import { dist } from "../../world";
import { airliftBusy } from "../airlift";
import type { AiState } from "../commander";
import { dropCondorId } from "../condor";
import { memos, type Memo } from "./memory";

/**
 * Condors free to lift Goliath `g`: ours, empty, not on a drop (ai/condor.ts)
 * or an airlift trip (ai/airlift/), not held for another Goliath; nearest
 * it first.
 */
export function freeCondors(
  w: World,
  faction: Faction,
  s: AiState,
  g: Unit,
  m: Memo,
): Unit[] {
  const held = new Set<number>();
  for (const [id, plan] of m.plans)
    if (id !== g.id) for (const c of plan.carriers) held.add(c);
  const drop = dropCondorId(s);
  const out: Unit[] = [];
  for (const u of w.units.values())
    if (
      u.faction === faction &&
      u.kind === "condor" &&
      canCarry(u) &&
      !isLoaded(u) &&
      !held.has(u.id) &&
      u.id !== drop &&
      !airliftBusy(s, u.id) &&
      (u.order.type === "idle" || u.order.type === "move")
    )
      out.push(u);
  return out.sort(
    (a, b) =>
      dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y) || a.id - b.id,
  );
}

/**
 * Condors the drop and airlift planners must leave alone: those on a lift
 * (a move, unload or stop to one redirects or sets down the Goliath) and
 * those held for one.
 */
export function liftCondors(
  w: World,
  faction: Faction,
  s: AiState,
): Set<number> {
  const out = new Set<number>();
  for (const u of w.units.values())
    if (u.faction === faction && u.order.type === "lift") out.add(u.id);
  const m = memos.get(s);
  if (m)
    for (const plan of m.plans.values())
      for (const id of plan.carriers) if (w.units.has(id)) out.add(id);
  return out;
}

/** Condors a lift is still short of (the Airpad builds them: commander.ts runPads). */
export function liftWantsCondors(
  w: World,
  faction: Faction,
  s: AiState,
): number {
  const m = memos.get(s);
  if (!m) return 0;
  let want = 0;
  for (const [id, plan] of m.plans) {
    if (plan.phase !== "lift" || plan.lifting) continue;
    const g = w.units.get(id);
    if (!g) continue;
    want += Math.max(
      0,
      2 - plan.carriers.length - freeCondors(w, faction, s, g, m).length,
    );
  }
  return Math.min(2, want);
}
