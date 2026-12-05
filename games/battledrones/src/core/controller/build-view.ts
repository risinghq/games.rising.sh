import { BUILDINGS, ECONOMY, TICK_RATE, UNITS } from "../../sim/balance";
import {
  paidFor,
  producerCap,
  producersOf,
  type Producer,
} from "../../sim/economy";
import { unitCost } from "../../sim/goliath";
import type {
  BuildingKind,
  Command,
  Faction,
  PendingBuilding,
  UnitKind,
  World,
} from "../../sim/types";
import { PLAYER } from "./side";

const PRODUCERS: ReadonlySet<BuildingKind> = new Set(
  Object.values(UNITS).map((u) => u.builtAt),
);
/** Does this building turn out units (so a tap with it selected sets its rally point)? HQ, Fab Plant, Airpad, Assembly Bay, Gantry. */
export const isProducer = (kind: BuildingKind): boolean => PRODUCERS.has(kind);

/**
 * Where a unit of `kind` from the build bar is queued: on a selected anchored
 * Goliath first (the player is looking at it), else the shortest queue, ties
 * going to the earlier producer (buildings in id order, then anchored
 * Goliaths, as sim/economy.ts producersOf lists them). Null when every queue
 * is full.
 */
export function pickProducer(
  w: World,
  kind: UnitKind,
  selected: ReadonlySet<number>,
  view?: BuildView,
): Producer | null {
  // (a sound duel: orders on their way count as queued already, and a producer sold or packing up is gone, BuildView)
  const len = (p: Producer) => p.queue.length + (view?.extra(p.id) ?? 0);
  const open = producersOf(w, PLAYER, kind).filter(
    (p) => len(p) < producerCap(kind) && !view?.closed(p.id),
  );
  const picked = open.filter((p) => p.goliath && selected.has(p.id));
  let best: Producer | null = null;
  for (const p of picked.length > 0 ? picked : open)
    if (!best || len(p) < len(best)) best = p;
  return best;
}

/**
 * A side's construction, scrap and queues as the build bar shows them: the
 * world's, with the placement and production orders still on their way
 * applied (Controller.inFlight). In a sound duel an order lands D ticks after
 * the tap, and the bar must not offer the same tap again meanwhile: a placed
 * building is no longer ready to place, one started is under construction,
 * a unit ordered is queued and paid for, a building sold is paid back and
 * gone, an anchored Goliath packing up trains no more. Without orders in
 * flight it is the world's own state.
 */
export interface BuildView {
  scrap: number;
  pending: PendingBuilding | null;
  /** Units queued at producer `id` beyond its queue in the world (of `kind` only, when given; negative: cancels on their way). */
  extra(id: number, kind?: UnitKind): number;
  /** Is producer `id` gone (sold), or a Goliath packing up (it trains only anchored)? */
  closed(id: number): boolean;
}

/** The build bar's state while buildView applies the orders in flight. */
interface Draft {
  scrap: number;
  pending: PendingBuilding | null;
  /** Units ordered (n 1) or cancelled (n -1) at a producer, with what each paid. */
  queued: { id: number; kind: UnitKind; n: number; paid: number }[];
  closed: Set<number>;
}

type OrderOf<T extends Command["type"]> = Extract<Command, { type: T }>;

function startBuilding(d: Draft, c: OrderOf<"startBuilding">): void {
  const b = BUILDINGS[c.building];
  if (d.pending || d.scrap < b.cost) return;
  d.scrap -= b.cost;
  d.pending = {
    kind: c.building,
    remaining: b.buildTime * TICK_RATE,
    ready: false,
  };
}

function cancelBuilding(d: Draft): void {
  if (d.pending) d.scrap += BUILDINGS[d.pending.kind].cost;
  d.pending = null;
}

function produce(
  d: Draft,
  c: OrderOf<"produce">,
  w: World,
  side: Faction,
): void {
  const cost = unitCost(w, side, c.unit);
  if (d.scrap < cost || d.closed.has(c.buildingId)) return;
  d.scrap -= cost;
  d.queued.push({ id: c.buildingId, kind: c.unit, n: 1, paid: cost });
}

// one of ours still on its way goes first; else one the world holds, refunded
function cancelProduce(d: Draft, c: OrderOf<"cancelProduce">): void {
  let i = d.queued.length - 1;
  while (i >= 0) {
    const q = d.queued[i]!;
    if (q.id === c.buildingId && q.kind === c.unit && q.n > 0) break;
    i--;
  }
  if (i >= 0) {
    d.scrap += d.queued[i]!.paid;
    d.queued.splice(i, 1);
  } else {
    d.scrap += UNITS[c.unit].cost;
    d.queued.push({ id: c.buildingId, kind: c.unit, n: -1, paid: 0 });
  }
}

// economy.ts sellBuilding: its health's share of the price, and what its queue
// paid: ours on the way in, the cancels on the way, refunded already, out
function sell(d: Draft, c: OrderOf<"sell">, w: World, side: Faction): void {
  const b = w.buildings.get(c.buildingId);
  if (!b || b.faction !== side || b.kind === "hq" || d.closed.has(b.id)) return;
  let paid = b.queue.reduce((s, q) => s + paidFor(q), 0);
  for (let k = d.queued.length - 1; k >= 0; k--) {
    const q = d.queued[k]!;
    if (q.id !== b.id) continue;
    paid += q.n > 0 ? q.paid : -UNITS[q.kind].cost;
    d.queued.splice(k, 1);
  }
  const share = b.hp / BUILDINGS[b.kind].hp;
  d.scrap += Math.floor(
    BUILDINGS[b.kind].cost * ECONOMY.sellRefund * share + paid,
  );
  d.closed.add(b.id);
}

function packUp(d: Draft, c: OrderOf<"packUp">, w: World): void {
  for (const id of c.unitIds) {
    const g = w.units.get(id)?.goliath;
    if (g && (g.mode === "anchored" || g.mode === "anchoring"))
      d.closed.add(id);
  }
}

function apply(d: Draft, c: Command, w: World, side: Faction): void {
  switch (c.type) {
    case "startBuilding":
      return startBuilding(d, c);
    case "cancelBuilding":
      return cancelBuilding(d);
    case "placeBuilding":
      if (d.pending?.ready) d.pending = null;
      return;
    case "produce":
      return produce(d, c, w, side);
    case "cancelProduce":
      return cancelProduce(d, c);
    case "sell":
      return sell(d, c, w, side);
    case "packUp":
      return packUp(d, c, w);
  }
}

/** buildView's rules: each order as the sim would take it now (economy.ts), in the order they were given. */
export function buildView(
  w: World,
  side: Faction,
  orders: readonly Command[] | null,
): BuildView {
  const f = w.factions[side];
  const d: Draft = {
    scrap: f.scrap,
    pending: f.pending,
    queued: [],
    closed: new Set(),
  };
  for (const c of orders ?? []) apply(d, c, w, side);
  return {
    scrap: d.scrap,
    pending: d.pending,
    extra: (id, kind) =>
      d.queued.reduce(
        (n, q) =>
          n +
          (q.id === id && (kind === undefined || q.kind === kind) ? q.n : 0),
        0,
      ),
    closed: (id) => d.closed.has(id),
  };
}
