// Holds the AI keeps for Goliath plans.
import { type Faction, type World } from "../../types";
import type { AiState } from "../commander";
import { memos, type Memo, type Plan } from "./memory";

/** Units the Goliath plans have a claim on this pass (escorts, strikes under way): other tactics leave them be. */
export function goliathHolds(w: World, s: AiState): number[] {
  const m = memos.get(s);
  if (!m) return [];
  const out: number[] = [];
  for (const plan of m.plans.values())
    for (const id of plan.escorts) if (w.units.has(id)) out.push(id);
  for (const h of m.hunts.values())
    for (const id of h.ids) if (w.units.has(id)) out.push(id);
  return out;
}

/** Plans for dead Goliaths go (their escorts and harvesters are free again). */
export function prune(w: World, faction: Faction, m: Memo): Plan[] {
  const gone: Plan[] = [];
  for (const [id, plan] of m.plans) {
    const g = w.units.get(id);
    if (!g || g.faction !== faction) {
      gone.push(plan);
      m.plans.delete(id);
    }
  }
  return gone;
}
