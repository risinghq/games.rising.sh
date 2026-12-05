import { TICK_RATE, UNITS } from "../../balance";
import { bannedBy, rulesOf } from "../../rules";
import type { Faction, Unit, World } from "../../types";
import { onHomeLand } from "../../world";
import type { AiState } from "../commander";
import { peekMemo } from "./memo";
import { AIRLIFT } from "./tuning";

/** Does this commander fly the airlift? On island-relay maps, every personality and difficulty does. */
export function airliftActive(
  w: World,
  faction: Faction,
  _s?: AiState,
): boolean {
  if (w.survival || !w.objectives.uplinks.some((l) => l.infantryOnly))
    return false;
  return (
    bannedBy(w, "condor", faction) === null &&
    bannedBy(w, "trooper", faction) === null
  );
}

/**
 * Is this unit cut off from its side's home land (a squad on an island,
 * whether it holds a relay or was stranded there)? Aircraft never are.
 * Only island maps (Rules.islands) have any.
 */
export function offHomeLand(w: World, faction: Faction, u: Unit): boolean {
  if (!w.rules?.islands || UNITS[u.kind].domain === "air") return false;
  return !onHomeLand(w, faction, Math.floor(u.x), Math.floor(u.y));
}

/** Squads the airlift has a claim on this pass (walking up a Condor's ramp): other tactics leave them be. */
export function airliftHolds(w: World, s: AiState): number[] {
  const m = peekMemo(s);
  if (!m) return [];
  const out: number[] = [];
  for (const lift of m.lifts.values())
    if (lift.phase === "boarding")
      for (const id of lift.squads) if (w.units.has(id)) out.push(id);
  return out;
}

/** Squads the plan wants to fly out now that aren't waiting at home: the Assembly Bay makes them first. */
export function airliftSquadsWanted(s: AiState): number {
  return peekMemo(s)?.wantSquads ?? 0;
}

/**
 * Should the Airpad build a Condor? Up to AIRLIFT.condors (alive and queued,
 * `have`): the first whenever we have none and can spare the scrap (else the
 * free replacement is on its way), more once the plan has relays waiting
 * that its Condors can't serve.
 */
export function airliftWantsCondor(
  w: World,
  faction: Faction,
  s: AiState,
  have: number,
): boolean {
  if (!airliftActive(w, faction, s)) return false;
  if (have >= AIRLIFT.condors[s.difficulty]) return false;
  if (have === 0)
    return !rulesOf(w).lifeline || w.factions[faction].scrap >= 450;
  const m = peekMemo(s);
  return (
    !!m && w.tick >= AIRLIFT.secondFrom * TICK_RATE && m.openTargets > have
  );
}

/** Is Condor `id` out on an airlift trip (boarding, outbound, coming back) or loaded? Not one to lend a Goliath's lift. */
export function airliftBusy(s: AiState, id: number): boolean {
  const lift = peekMemo(s)?.lifts.get(id);
  return !!lift && (lift.phase !== "home" || lift.squads.length > 0);
}
