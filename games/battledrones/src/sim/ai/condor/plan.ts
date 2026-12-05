import { dropPoint } from "../../transport";
import type { Command, Faction, Unit, World } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import type { CondorContext } from "./context";
import { dropsCondors } from "./eligibility";
import type { Flight } from "./flight";
import { condorMemo, noteLoss, setDropPhase, type CondorMemo } from "./memo";
import {
  phaseBoarding,
  phaseDrop,
  phaseLoaded,
  phaseReady,
  phaseReturn,
  phaseTransit,
} from "./phases";
import { planRaiders } from "./raiders";

/** Where the Condor waits: just behind the HQ, away from the enemy, over ground squads can walk up to. */
function homePoint(
  w: World,
  faction: Faction,
  hqC: { x: number; y: number },
): { x: number; y: number } {
  const enemyGuess = { x: w.width - hqC.x, y: w.height - hqC.y };
  const back = Math.max(1, dist(hqC.x, hqC.y, enemyGuess.x, enemyGuess.y));
  const behind = {
    x: hqC.x - ((enemyGuess.x - hqC.x) / back) * 2.5,
    y: hqC.y - ((enemyGuess.y - hqC.y) / back) * 2.5,
  };
  return dropPoint(w, faction, behind.x, behind.y) ?? behind;
}

/**
 * The Condor this plan flies: the one it already tracks, else the first of ours
 * that is not on a Goliath's lift (an order to it would redirect or set down the
 * Goliath). Null when there is none.
 */
function trackedCondor(
  w: World,
  faction: Faction,
  m: CondorMemo,
  ctx: CondorContext,
): Unit | null {
  const lifting = (u: Unit) => u.order.type === "lift" || !!ctx.skip?.has(u.id);
  const current = m.condorId !== null ? w.units.get(m.condorId) : undefined;
  if (current && !lifting(current)) return current;
  if (current) m.condorId = null; // (not lost: lent out)
  for (const u of w.units.values()) {
    if (u.faction !== faction || u.kind !== "condor" || lifting(u)) continue;
    m.condorId = u.id;
    if (u.id > m.lastAdopted) m.built++; // (one back from a Goliath's lift isn't a new one)
    m.lastAdopted = Math.max(m.lastAdopted, u.id);
    setDropPhase(m, "ready", w.tick);
    m.squads = [];
    m.turnedBack = false;
    return u;
  }
  setDropPhase(m, "ready", w.tick);
  m.squads = [];
  return null;
}

/** One decision pass of the drop plan: board, fly, drop, raid, come home. */
export function planCondor(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: CondorContext,
): Command[] {
  const cmds: Command[] = [];
  if (!dropsCondors(w, faction, s)) return cmds;
  const m = condorMemo(s);
  planRaiders(w, faction, m, ctx, cmds);
  noteLoss(w, m);
  const condor = trackedCondor(w, faction, m, ctx);
  if (!condor) return cmds;
  const f: Flight = {
    w,
    faction,
    s,
    ctx,
    m,
    condor,
    home: homePoint(w, faction, ctx.hqC),
    cmds,
  };
  switch (m.phase) {
    case "ready":
      phaseReady(f);
      break;
    case "boarding":
      phaseBoarding(f);
      break;
    case "loaded":
      phaseLoaded(f);
      break;
    case "transit":
      phaseTransit(f);
      break;
    case "drop":
      phaseDrop(f);
      break;
    case "return":
      phaseReturn(f);
      break;
  }
  return cmds;
}
