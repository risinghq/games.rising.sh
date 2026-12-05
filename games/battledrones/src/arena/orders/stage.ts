import { UNITS } from "../../sim/balance";
import { goliathReachAt, orderedToMove } from "../../sim/goliath";
import { routeLiftCommand } from "../../sim/lift";
import { applyTransportCommand } from "../../sim/transport";
import type { Command, Unit, World } from "../../sim/types";

/** Stage unit orders with the same lift routing as the live sim; a carrier keeps its lift order while flying the group. */
export function stageUnitCommand(
  w: World,
  c: Extract<
    Command,
    { type: "move" | "attackMove" | "attack" | "stop" | "unload" }
  >,
): void {
  const handled = routeLiftCommand(w, c);
  if (c.type === "unload") {
    applyTransportCommand(w, {
      ...c,
      unitIds: c.unitIds.filter((id) => !handled.has(id)),
    });
    return;
  }
  for (const id of c.unitIds) {
    const u = w.units.get(id);
    if (!u || u.faction !== c.faction || handled.has(id)) continue;
    u.path = null;
    if (c.type === "attack") u.order = { type: "attack", targetId: c.targetId };
    else {
      u.autoTargetId = null;
      if (c.type === "stop") u.order = { type: "idle" };
      else {
        u.order = { type: c.type, x: c.x, y: c.y };
        orderedToMove(w, u);
      }
    }
  }
}

export function unitCanHit(u: Unit, domain: "ground" | "air"): boolean {
  if (u.goliath) return !u.goliath.lift && goliathReachAt(u, domain) > 0;
  const t = UNITS[u.kind].targets;
  return UNITS[u.kind].dps > 0 && (t === "both" || t === domain);
}
