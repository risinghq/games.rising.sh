import type { Command, World } from "../../sim/types";

/** A `lift` this phone sent that hasn't been stepped yet: the Goliath, and the Condors it named. */
export interface LiftInFlight {
  goliathId: number;
  condors: readonly number[];
}

const isLiftOrder = (
  c: Command,
): c is Extract<Command, { type: "move" | "attackMove" | "unload" | "stop" }> =>
  c.type === "move" ||
  c.type === "attackMove" ||
  c.type === "unload" ||
  c.type === "stop";

/**
 * Lift groups first. The codec splits a long unit list into pieces the
 * lockstep seals into turns of their own, and a Goliath whose lift is still
 * hooking on obeys a move only when its Condors are named in the same command
 * (src/sim/lift.ts HeldLiftOrders): a select-all whose Goliath fell in an
 * earlier piece than its Condors would leave the Goliath behind.
 *
 * Each order a lift takes that names a Goliath still hooking on together with
 * any of its Condors becomes one command naming exactly that Goliath and those
 * Condors, then the order for the rest of its units (none left: nothing). A
 * Goliath counts as hooking on while its lift is in the world, and while a
 * lift for it is on its way: `inFlight` (sent, not stepped yet) or earlier in
 * `cmds`. Lifts and other commands pass unchanged. A small command is never
 * split.
 *
 * The Controller's own taps never send such a lift's members anywhere while it
 * hooks on or is on its way (Controller.ahead), so this is for orders made
 * otherwise (an AI driving the Controller, as the tests do).
 */
export function liftGroupsFirst(
  w: World,
  cmds: readonly Command[],
  inFlight: readonly LiftInFlight[] = [],
): Command[] {
  const out: Command[] = [];
  const sent = inFlight.slice();
  for (const c of cmds) {
    if (c.type === "lift")
      sent.push({ goliathId: c.goliathId, condors: c.unitIds });
    if (!isLiftOrder(c)) {
      out.push(c);
      continue;
    }
    const grouped = new Set<number>();
    const groups: number[][] = [];
    for (const id of c.unitIds) {
      const g = w.units.get(id);
      if (!g?.goliath || g.faction !== c.faction || grouped.has(id)) continue;
      // its Condors: the lift's while it hooks on, and those any lift on its way names
      const lift = g.goliath.lift;
      const condors = new Set(lift?.phase === "hooking" ? lift.carriers : []);
      for (const l of sent)
        if (l.goliathId === id) for (const cid of l.condors) condors.add(cid);
      const ids = [id];
      for (const cid of c.unitIds)
        if (condors.has(cid) && !grouped.has(cid) && !ids.includes(cid))
          ids.push(cid);
      if (ids.length === 1) continue; // (its Condors not named: it waits, as a single order would leave it)
      for (const i of ids) grouped.add(i);
      groups.push(ids);
    }
    if (groups.length === 0) {
      out.push(c);
      continue;
    }
    for (const ids of groups) out.push({ ...c, unitIds: ids });
    const rest = c.unitIds.filter((id) => !grouped.has(id));
    if (rest.length > 0) out.push({ ...c, unitIds: rest });
  }
  return out;
}
