import { OPENER_IDS, openerBlocked } from "../../sim/openers";
import type { Faction, World } from "../../sim/types";
import { frameOf } from "../frame";
import {
  buildOrder,
  cancelOrder,
  produceOrder,
  rallyOrder,
  sellOrder,
} from "./economy-verbs";
import { norm } from "./names";
import { openerOrder } from "./opener";
import { calldownOrder } from "./power-verbs";
import { Refused, refuse } from "./refusal";
import type { Order, OrderBatch } from "./types";
import {
  anchorOrder,
  attackOrder,
  boardOrder,
  harvestOrder,
  liftOrder,
  moveOrder,
  stopOrder,
  unloadOrder,
} from "./unit-verbs";

/** Each verb's handler. The first verb found in an order's keys decides it, so the list order matters ("attackmove" before "move"). */
const HANDLERS: Record<string, (order: Order) => string> = {
  opener: openerOrder,
  attackmove: moveOrder,
  move: moveOrder,
  attack: attackOrder,
  stop: stopOrder,
  harvest: harvestOrder,
  produce: produceOrder,
  cancel: cancelOrder,
  build: buildOrder,
  sell: sellOrder,
  rally: rallyOrder,
  calldown: calldownOrder,
  board: boardOrder,
  unload: unloadOrder,
  anchor: anchorOrder,
  packup: anchorOrder,
  pack: anchorOrder,
  lift: liftOrder,
};
const VERBS = Object.keys(HANDLERS);

/** The orders as a list: a JSON string is parsed, a single object is wrapped. Null (and a refusal line) when the string is not JSON. */
function orderList(orders: unknown, out: OrderBatch): unknown[] | null {
  let list: unknown;
  if (typeof orders === "string") {
    try {
      list = JSON.parse(orders);
    } catch {
      out.results.push(
        `refused: orders must be a JSON list of order objects, got ${JSON.stringify(orders).slice(0, 80)}`,
      );
      return null;
    }
  } else list = orders;
  return Array.isArray(list) ? list : [list];
}

/** Refuse any order but an opener until the opener is picked. */
function requireOpenerPhase(staged: World, side: Faction, verb: string): void {
  if (verb === "opener") return;
  if (OPENER_IDS.every((id) => openerBlocked(staged, side, id)))
    refuse(
      "the deployment round hasn't ended: call end_round to begin play (openers are disabled by these match rules)",
    );
  refuse(
    `the battle hasn't started: pick an opener first with {"opener": "blitz" | "industry" | "airwing"}`,
  );
}

function checkOne(
  staged: World,
  side: Faction,
  raw: unknown,
  phase: "opener" | "play",
  out: OrderBatch,
): string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    refuse(`expected an object like {"move": [12], "to": [30, 25]}`);
  const o = Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([k, v]) => [
      norm(k),
      v,
    ]),
  );
  const verb = VERBS.find((v) => v in o);
  if (!verb)
    refuse(
      `unknown order ${JSON.stringify(raw).slice(0, 80)}: use one of move, attack_move, attack, stop, harvest, produce, cancel, build, sell, rally, calldown, board, unload, anchor, pack_up, lift`,
    );
  if (phase === "opener") requireOpenerPhase(staged, side, verb!);
  return HANDLERS[verb!]!({
    w: staged,
    fr: frameOf(staged, side),
    side,
    verb: verb!,
    o,
    out,
  });
}

/**
 * Parse and check a list of orders for `side` against `staged` (mutated: its
 * economy and unit orders advance as each order is accepted).
 */
export function parseOrders(
  staged: World,
  side: Faction,
  orders: unknown,
  phase: "opener" | "play",
): OrderBatch {
  const out: OrderBatch = { commands: [], results: [] };
  const list = orderList(orders, out);
  if (!list) return out;
  list.forEach((raw, i) => {
    try {
      out.results.push(
        `${i + 1}. ok: ${checkOne(staged, side, raw, phase, out)}`,
      );
    } catch (e) {
      if (!(e instanceof Refused)) throw e;
      out.results.push(`${i + 1}. refused: ${e.message}`);
    }
  });
  if (list.length === 0) out.results.push("(no orders given)");
  return out;
}
