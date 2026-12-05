import { UNITS } from "../../balance";
import type { Command, Faction, Unit, World } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import type { CondorContext } from "./context";
import { frontDrop, planDrop, type DropPlan } from "./drop-plan";
import { known, noteDropThreats, setDropPhase, type CondorMemo } from "./memo";
import { CONDOR_AI } from "./tuning";

/** Seats in a Condor. */
export const CAPACITY = UNITS.condor.capacity ?? 2;

/** Everything one decision pass needs about the Condor it is flying. */
export interface Flight {
  w: World;
  faction: Faction;
  s: AiState;
  ctx: CondorContext;
  m: CondorMemo;
  condor: Unit;
  /** Where the Condor waits: just behind the HQ, over ground squads can walk up to. */
  home: { x: number; y: number };
  cmds: Command[];
}

export function aboard(f: Flight): number[] {
  return (f.condor.passengers ?? []).map((p) => p.id);
}

/** Squads' worth aboard (what a landing zone's guards are weighed against). */
export function cargo(f: Flight): number {
  return (f.condor.passengers ?? []).reduce(
    (v, u) => v + UNITS[u.kind].cost,
    0,
  );
}

/** Set the squads down where it stands and start the pause before the next boarding. */
export function unloadHome(f: Flight): void {
  f.cmds.push({ type: "unload", faction: f.faction, unitIds: [f.condor.id] });
  f.m.lastDrop = f.w.tick;
  setDropPhase(f.m, "return", f.w.tick);
}

export function goHome(f: Flight): void {
  const { condor, home } = f;
  if (
    dist(condor.x, condor.y, home.x, home.y) > 2 &&
    condor.order.type === "idle"
  )
    f.cmds.push({
      type: "move",
      faction: f.faction,
      unitIds: [condor.id],
      x: home.x,
      y: home.y,
    });
}

/** Off on a planned trip: by its flank waypoint, or straight in to drop. */
export function fly(f: Flight, plan: DropPlan): void {
  const { m } = f;
  m.drop = plan.drop;
  m.field = plan.line;
  m.waypoint = plan.waypoint;
  m.goal = plan.goal;
  if (plan.waypoint) {
    f.cmds.push({
      type: "move",
      faction: f.faction,
      unitIds: [f.condor.id],
      x: plan.waypoint.x,
      y: plan.waypoint.y,
    });
    setDropPhase(m, "transit", f.w.tick);
  } else {
    f.cmds.push({
      type: "unload",
      faction: f.faction,
      unitIds: [f.condor.id],
      x: plan.drop.x,
      y: plan.drop.y,
    });
    setDropPhase(m, "drop", f.w.tick);
  }
}

/** A way in for squads worth `value`: a harvester raid, else (in an assault) a lift up to the wave. */
export function wayIn(f: Flight, value: number): DropPlan | null {
  const enemies = known(f.w, f.faction, f.m);
  return (
    planDrop(f.w, f.faction, f.condor, f.ctx.hqC, enemies, value) ??
    (f.s.mode === "assault"
      ? frontDrop(f.w, f.faction, f.condor, f.ctx, enemies)
      : null)
  );
}

/** Taking fire on the way in (CONDOR_AI.abortLoss of its HP since launch)? */
export function hurt(f: Flight): boolean {
  return f.condor.hp < f.m.launchHp - UNITS.condor.hp * CONDOR_AI.abortLoss;
}

/**
 * Call the trip off: home with the squads, who are set down there and walk
 * (and the next boarding waits CONDOR_AI.every), remembering what it ran into.
 */
export function turnBack(f: Flight): void {
  noteDropThreats(f.w, f.faction, f.m, f.condor);
  f.cmds.push({
    type: "move",
    faction: f.faction,
    unitIds: [f.condor.id],
    x: f.home.x,
    y: f.home.y,
  });
  f.m.lastDrop = f.w.tick;
  f.m.turnedBack = true;
  setDropPhase(f.m, "return", f.w.tick);
}
