import { UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import type { Unit } from "../../types";
import { dist } from "../../world";
import type { CondorContext } from "./context";
import { CONDOR_AI } from "./tuning";

/**
 * Up to `n` squads free to fly: idle or just walking somewhere (to a guard
 * post, a staging point: not in a fight), healthy, not spoken for, within
 * CONDOR_AI.reach of the Condor and of home, nearest the Condor first.
 * (Not Sniper Teams: they're no use against a harvester.)
 */
export function recruits(condor: Unit, ctx: CondorContext, n: number): Unit[] {
  return ctx.army
    .filter(
      (u) =>
        isInfantry(u.kind) &&
        u.kind !== "sniper" &&
        (u.order.type === "idle" || u.order.type === "attackMove") &&
        !ctx.used.has(u.id) &&
        u.hp >= UNITS[u.kind].hp * CONDOR_AI.minHp &&
        dist(u.x, u.y, condor.x, condor.y) <= CONDOR_AI.reach &&
        dist(u.x, u.y, ctx.hqC.x, ctx.hqC.y) <= CONDOR_AI.reach,
    )
    .sort(
      (a, b) =>
        dist(a.x, a.y, condor.x, condor.y) - dist(b.x, b.y, condor.x, condor.y),
    )
    .slice(0, n);
}
