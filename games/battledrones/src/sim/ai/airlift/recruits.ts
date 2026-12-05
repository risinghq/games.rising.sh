import { UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import type { Faction, Unit, World } from "../../types";
import { dist, sideFrame } from "../../world";
import type { AiState } from "../commander";
import type { AirliftContext } from "./context";
import type { Island } from "./islands";
import type { Point } from "./memo";
import { CONDOR_SEATS, type Targets } from "./targets";
import { AIRLIFT } from "./tuning";

/** Squads free to board a Condor, and the spare ones on islands already held. */
export interface Recruits {
  /** Free squads at home, in the order they are called. */
  pool: readonly Unit[];
  /** The pool's squads nobody has used yet this pass. */
  free(): Unit[];
  /** Claim up to `n` free squads from the pool. */
  take(n: number): Unit[];
  /**
   * Spare squads on a relay we hold, crewed and quiet (no enemy squad or drone
   * in sight there): those beyond its crew, Rocket Squads kept back (they are
   * its anti-air), at most a Condor's load. The first such island, in our frame.
   */
  surplus(): { it: Island; squads: Unit[] } | null;
}

export function gatherRecruits(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: AirliftContext,
  islands: readonly Island[],
  home: Point,
  targets: Targets,
): Recruits {
  const fr = sideFrame(w, faction);
  // squads free to fly, nearest home first (Sniper Teams only when nobody else is free;
  // Rocket Squads first once the enemy flies drones: a garrison is its own anti-air)
  const rank = (u: Unit) =>
    u.kind === "sniper"
      ? 2
      : u.kind === "rocket-squad" && s.seenAir >= 2
        ? 0
        : 1;
  const pool = ctx.army
    .filter(
      (u) =>
        isInfantry(u.kind) &&
        !ctx.used.has(u.id) &&
        (u.order.type === "idle" || u.order.type === "attackMove") &&
        u.autoTargetId === null &&
        u.hp >= UNITS[u.kind].hp * AIRLIFT.minHp &&
        dist(u.x, u.y, home.x, home.y) <= AIRLIFT.reach,
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        dist(a.x, a.y, home.x, home.y) - dist(b.x, b.y, home.x, home.y),
    );

  const free = () => pool.filter((u) => !ctx.used.has(u.id));

  const take = (n: number): Unit[] => {
    const out: Unit[] = [];
    for (const u of pool) {
      if (out.length >= n) break;
      if (ctx.used.has(u.id)) continue;
      out.push(u);
      ctx.used.add(u.id);
    }
    return out;
  };

  const surplus = (): { it: Island; squads: Unit[] } | null => {
    const inFrame = [...islands].sort(
      (a, b) =>
        fr.toFrame(a.l).y - fr.toFrame(b.l).y ||
        fr.toFrame(a.l).x - fr.toFrame(b.l).x,
    );
    for (const it of inFrame) {
      const extra = it.ours.length - targets.crewOf(it.l);
      if (it.l.owner !== faction || !it.l.crewed || extra <= 0 || it.guard > 0)
        continue;
      const squads = it.ours
        .filter(
          (u) =>
            u.order.type === "idle" &&
            u.autoTargetId === null &&
            u.hp >= UNITS[u.kind].hp * AIRLIFT.minHp,
        )
        .sort(
          (a, b) =>
            (a.kind === "rocket-squad" ? 1 : 0) -
              (b.kind === "rocket-squad" ? 1 : 0) || a.id - b.id,
        )
        .slice(0, Math.min(extra, CONDOR_SEATS));
      if (squads.length > 0) return { it, squads };
    }
    return null;
  };

  return { pool, free, take, surplus };
}
