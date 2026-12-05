import { applyCommand } from "./commands";
import { cleanupDeaths, tickCombat } from "./combat";
import { tickCrush } from "./combat/crush";
import {
  tickConstruction,
  tickHarvest,
  tickProduction,
  tickTrickle,
} from "./economy";
import { FOG } from "./balance";
import { tickFog } from "./fog";
import { tickGoliaths, tickLove } from "./goliath";
import { tickLift, type HeldLiftOrders } from "./lift";
import { tickLifeline } from "./lifeline";
import { tickSurvival } from "./modes/survival";
import { tickMovement, vehicleSpots } from "./movement";
import { tickOps } from "./ops";
import { tickObjectives } from "./objectives";
import { chargePowers, tickPowers } from "./powers";
import { tickSalvage } from "./salvage";
import { tickTransport } from "./transport";
import type { Command, World } from "./types";

/** Advance the world exactly one tick, applying this tick's commands first. */
export function step(w: World, commands: Command[]): void {
  w.fx = []; // (first: a decided world must not hand the deciding tick's events out again)
  if (w.winner) return;
  // orders a hooking Goliath ignored, kept for this tick's commands only (lift.ts HeldLiftOrders; one command can't need it)
  const held: HeldLiftOrders | undefined =
    commands.length > 1 ? { ignored: new Map(), freed: [] } : undefined;
  for (const c of commands) applyCommand(w, c, held);
  const spots = vehicleSpots(w); // (before anything drives: squads step aside only for a vehicle on the move)
  tickConstruction(w);
  tickProduction(w);
  tickHarvest(w);
  tickTrickle(w);
  tickPowers(w); // calldowns land, stuns wear off (powers.ts)
  const engaged = tickCombat(w);
  tickTransport(w); // squads board Condors, Condors fly drops (transport.ts)
  tickLift(w); // Condor pairs hook onto and carry Goliaths (lift.ts)
  const crushers = tickMovement(w, engaged, spots); // (separates too)
  if (crushers.length > 0) tickCrush(w, crushers);
  cleanupDeaths(w);
  tickGoliaths(w); // anchoring and packing up, weapon systems going offline and rebooting (goliath.ts)
  tickLove(w); // Robot Love: enemy Goliaths that meet fall in love, a draw (goliath.ts)
  if (w.lifeline) tickLifeline(w); // a side left with no Condor gets a free one (lifeline.ts)
  tickSalvage(w);
  tickObjectives(w); // Uplink capture bars and income, supply drops (objectives.ts)
  chargePowers(w); // Command meters fill from this tick's losses
  if (w.survival) tickSurvival(w);
  if (w.ops) tickOps(w);
  if (w.tick % FOG.intervalTicks === 0) tickFog(w);
  w.tick++;
}
