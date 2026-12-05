import { TICK_RATE } from "../../balance";
import { bannedBy, infantryArmy, rulesOf } from "../../rules";
import type { Faction, World } from "../../types";
import type { AiState } from "../commander";
import { condorMemo, noteLoss } from "./memo";
import { CONDOR_AI } from "./tuning";

/**
 * Does this commander fly Condor drops at all? Rush and Balanced do, and
 * under Infantry War or Airborne every personality does (the Condor is the
 * only raider, or there is one parked at home from the start); never on
 * Easy, in Last Stand, under rules that ban infantry or the Condor, or for a
 * commander told never to raid (an op's dug-in defender).
 */
export function dropsCondors(w: World, faction: Faction, s: AiState): boolean {
  if (
    s.difficulty === "easy" ||
    w.survival ||
    !Number.isFinite(s.strategy.harassGroup)
  )
    return false;
  // island relays: every Condor flies the airlift (ai/airlift/), not raids
  if (w.objectives.uplinks.some((l) => l.infantryOnly)) return false;
  const everyone =
    infantryArmy(w, faction) || rulesOf(w).startUnits.includes("condor");
  if (s.strategy.name !== "rush" && s.strategy.name !== "balanced" && !everyone)
    return false;
  return (
    bannedBy(w, "condor", faction) === null &&
    bannedBy(w, "trooper", faction) === null
  );
}

/**
 * A commander handed a Condor by the match rules (Airborne) that flies drops:
 * every personality then keeps an Assembly Bay and a share of its army in
 * squads, so the dropship has someone to carry (commander.ts).
 */
export function flysGivenCondor(
  w: World,
  faction: Faction,
  s: AiState,
): boolean {
  return (
    rulesOf(w).startUnits.includes("condor") && dropsCondors(w, faction, s)
  );
}

/**
 * Should the airpad build a Condor now? One at a time, once infantry is in
 * play, from shortly before the first drop is due; a lost one is rebuilt
 * after a pause, up to CONDOR_AI.maxBuilt a match. `have` counts Condors
 * alive and queued.
 */
export function wantCondor(
  w: World,
  faction: Faction,
  s: AiState,
  have: number,
  squads: number,
): boolean {
  if (have > 0 || !dropsCondors(w, faction, s)) return false;
  const m = condorMemo(s);
  noteLoss(w, m); // (production runs before the tactics: a Condor lost since the last pass counts already)
  if (
    m.built >= CONDOR_AI.maxBuilt ||
    w.tick - m.lostTick < CONDOR_AI.rebuild * TICK_RATE
  )
    return false;
  return w.tick >= (CONDOR_AI.from - 20) * TICK_RATE && squads >= 2;
}
