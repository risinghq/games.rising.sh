import { GOLIATH, UNITS } from "../balance";
import { GOLIATH_WEAPONS, goliathReachAt, weaponReady } from "../goliath";
import type { Unit, World } from "../types";
import { atan2 } from "../fmath";
import type { Incident } from "./damage";
import {
  canHit,
  distTo,
  engageable,
  findTarget,
  hidden,
  targetPosition,
} from "./targets";
import { fire } from "./weapons";

/**
 * A Goliath's weapon systems, each on its own clock (goliath.ts): every one
 * that is up shoots the Goliath's ordered target when it can reach it, else
 * keeps on what it was shooting while that stays in its reach (switching to
 * an enemy Mender that comes into it: kill the healer first), else takes the
 * best target in its own reach. It fires on the move. The torso turns to the
 * heaviest weapon's target. Returns true when it should hold its ground: an
 * attack order's target is under fire, or (attack-move) anything is.
 */
export function goliathWeapons(
  w: World,
  u: Unit,
  healers: Unit[],
  incidents: Incident[],
): boolean {
  const g = u.goliath!;
  let ordered: number | null = null;
  if (u.order.type === "attack") {
    const id = u.order.targetId;
    const t = targetPosition(w, id);
    // (the reach of the weapons it still has that can hit it: a Goliath's shrinks as they go)
    const reach = t ? goliathReachAt(u, t.domain) : 0;
    if (!t || hidden(w, u.faction, id) || reach === 0) {
      u.order = { type: "idle" }; // gone, out of reach, or vanished into the woods
    } else if (
      distTo(w, id, u.x, u.y) > reach &&
      !engageable(w, u, id, reach)
    ) {
      u.order = { type: "idle" }; // across the water from us
    } else ordered = id;
  }
  let holds = false;
  let aimAt: { x: number; y: number } | null = null;
  for (const k of GOLIATH_WEAPONS) {
    const ws = g.weapons[k];
    if (!weaponReady(u, k)) {
      ws.targetId = null;
      continue;
    }
    const st = GOLIATH.weapons[k];
    const minR = st.minRange ?? 0;
    const inReach = (id: number | null): id is number => {
      if (id === null) return false;
      const t = targetPosition(w, id);
      if (!t || !canHit(st.targets, t.domain) || hidden(w, u.faction, id))
        return false;
      const d = distTo(w, id, u.x, u.y);
      return d <= st.range && d >= minR;
    };
    let tid: number | null = null;
    if (inReach(ordered)) tid = ordered;
    else {
      const keep = inReach(ws.targetId) ? ws.targetId : null;
      const cur = keep !== null ? w.units.get(keep) : undefined;
      if (
        keep !== null &&
        (healers.length === 0 || (cur && UNITS[cur.kind].heal))
      )
        tid = keep;
      else {
        const found = findTarget(
          w,
          u.faction,
          st.targets,
          u.x,
          u.y,
          st.range,
          minR,
        );
        const fu = found ? w.units.get(found.id) : undefined;
        // a Mender that came into reach takes over; otherwise keep what we had
        tid =
          keep !== null && !(fu && UNITS[fu.kind].heal)
            ? keep
            : (found?.id ?? null);
      }
    }
    ws.targetId = tid;
    if (tid === null) continue;
    if (tid === ordered || u.order.type === "attackMove") holds = true;
    fire(w, { unit: u }, tid, incidents, { stats: st, state: ws });
    aimAt = targetPosition(w, tid);
  }
  if (aimAt) u.aim = atan2(aimAt.x - u.x, -(aimAt.y - u.y));
  return holds;
}
