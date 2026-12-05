import { UNITS } from "../../balance";
import type { Command, Faction, World } from "../../types";
import { canGetWithin, dist, moveClassOf } from "../../world";
import { USELESS, effectiveness } from "../intel";
import type { AirliftContext } from "./context";
import type { Island } from "./islands";
import type { Point } from "./memo";
import { AIRLIFT } from "./tuning";

/**
 * Enemy Condors (unarmed: the threat response skips them) seen within
 * AIRLIFT.interceptRadius of a relay we hold or crew, of our base, or of a
 * Condor of ours: our idle units that can shoot them down go after them,
 * Raptors first. Ground units only when close and able to get in range
 * (never across the sea). Enemy drones over an island our squads hold are
 * chased the same way.
 */
export function intercepts(
  w: World,
  faction: Faction,
  ctx: AirliftContext,
  islands: readonly Island[],
): Command[] {
  const cmds: Command[] = [];
  const R = AIRLIFT.interceptRadius;
  const ourCondors = ctx.mine.filter((u) => u.kind === "condor");
  // their drones over an island our squads hold: the garrison can't run, so the fighters come
  const bombers = new Set(
    islands
      .filter((it) => it.ours.length > 0)
      .flatMap((it) => it.air.map((u) => u.id)),
  );
  for (const e of ctx.seen) {
    const near = (p: Point, r = R) => dist(e.x, e.y, p.x, p.y) <= r;
    if (e.kind === "condor") {
      const relevant =
        islands.some(
          (it) => (it.l.owner === faction || it.ours.length > 0) && near(it.l),
        ) ||
        near(ctx.hqC, R + 4) ||
        ourCondors.some((c) => near(c, 8));
      if (!relevant) continue;
    } else if (!bombers.has(e.id)) continue;
    const chasing = ctx.army.filter(
      (u) => u.order.type === "attack" && u.order.targetId === e.id,
    ).length;
    const want = AIRLIFT.interceptors;
    if (chasing >= want) continue;
    const able = ctx.army
      .filter((u) => {
        if (
          ctx.used.has(u.id) ||
          u.order.type !== "idle" ||
          u.kind === "condor"
        )
          return false;
        if (effectiveness(u.kind, e.kind) < USELESS) return false;
        if (UNITS[u.kind].domain === "air") return true;
        return (
          dist(u.x, u.y, e.x, e.y) <= AIRLIFT.interceptGround &&
          canGetWithin(
            w,
            moveClassOf(u.kind),
            u.x,
            u.y,
            e.x,
            e.y,
            UNITS[u.kind].range,
          )
        );
      })
      .sort(
        (a, b) =>
          (a.kind === "raptor" ? 0 : 1) - (b.kind === "raptor" ? 0 : 1) ||
          dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y),
      )
      .slice(0, want - chasing);
    if (able.length === 0) continue;
    for (const u of able) ctx.used.add(u.id);
    cmds.push({
      type: "attack",
      faction,
      unitIds: able.map((u) => u.id),
      targetId: e.id,
    });
  }
  return cmds;
}
