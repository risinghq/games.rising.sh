import { BUILDINGS, ECONOMY, GOLIATH, TICK_RATE, UNITS } from "../balance";
import {
  anchoredGoliaths,
  goliathTrainer,
  goliathsOf,
  isAnchored,
  trainableAt,
  unitCost,
} from "../goliath";
import {
  type Faction,
  type QueueItem,
  type Unit,
  type UnitKind,
  type World,
} from "../types";
import { hasBuilding } from "../world";
import { bannedBy } from "../rules";
import { unitBlocker } from "./tech";

/** What a queued unit cost (and a cancel refunds): its price when queued. */
export const paidFor = (q: QueueItem): number => q.paid ?? UNITS[q.kind].cost;

/** Most units a producer queues at once (a Gantry: one Goliath on the cradle). */
const queueCap = (kind: UnitKind): number =>
  kind === "goliath" ? GOLIATH.queueMax : ECONOMY.maxQueue;

/**
 * Why an anchored Goliath can't train `kind` now (null = it can): robot
 * infantry (and under Nomads, Harvesters) only, while anchored, under the
 * usual tech and bans — but no Assembly Bay needed (the Goliath is the barracks).
 */
export function trainBlocker(w: World, g: Unit, kind: UnitKind): string | null {
  if (!g.goliath || !trainableAt(w, kind)) return "Can't train that";
  const banned = bannedBy(w, kind, g.faction);
  if (banned) return banned;
  const req = UNITS[kind].requires;
  if (req && !hasBuilding(w, g.faction, req))
    return `Needs ${BUILDINGS[req].name}`;
  if (!isAnchored(g)) return "Anchor to train";
  return null;
}

export function produceUnit(
  w: World,
  faction: Faction,
  buildingId: number,
  kind: UnitKind,
): void {
  const f = w.factions[faction];
  const stats = UNITS[kind];
  if (!stats) return;
  const b = w.buildings.get(buildingId);
  if (!b) {
    // an anchored Goliath trains infantry
    const g = goliathTrainer(w, buildingId, faction);
    if (!g || trainBlocker(w, g, kind)) return;
    const q = g.goliath!.queue;
    if (q.length >= ECONOMY.maxQueue || f.scrap < stats.cost) return;
    f.scrap -= stats.cost;
    q.push({ kind, remaining: stats.buildTime * TICK_RATE });
    return;
  }
  if (b.faction !== faction || stats.builtAt !== b.kind) return;
  if (unitBlocker(w, faction, kind)) return;
  if (b.queue.length >= queueCap(kind)) return;
  const cost = unitCost(w, faction, kind);
  if (f.scrap < cost) return;
  f.scrap -= cost;
  b.queue.push({
    kind,
    remaining: stats.buildTime * TICK_RATE,
    ...(cost !== stats.cost ? { paid: cost } : {}),
  });
}

/** Somewhere `kind` can be queued: a building, or an anchored Goliath (infantry). */
export interface Producer {
  id: number;
  queue: QueueItem[];
  /** The Goliath, when it is one (else null: a building). */
  goliath: Unit | null;
}

/**
 * Every producer of `kind` for `faction`, buildings first (in id order), then
 * anchored Goliaths for robot infantry. The HUD's queue counts, the shortest-
 * queue pick and "cancel one" all go through this.
 */
export function producersOf(
  w: World,
  faction: Faction,
  kind: UnitKind,
): Producer[] {
  const out: Producer[] = [];
  for (const b of w.buildings.values())
    if (b.faction === faction && b.kind === UNITS[kind].builtAt)
      out.push({ id: b.id, queue: b.queue, goliath: null });
  if (trainableAt(w, kind))
    for (const g of anchoredGoliaths(w, faction))
      out.push({ id: g.id, queue: g.goliath!.queue, goliath: g });
  return out;
}

/**
 * Every queue holding `kind` for `faction`: producersOf's, plus a Goliath's
 * that packed up with squads still queued (paused till it digs in again, and
 * paid for, so the HUD still counts them and can cancel one).
 */
export function queuesOf(
  w: World,
  faction: Faction,
  kind: UnitKind,
): Producer[] {
  const out = producersOf(w, faction, kind);
  if (trainableAt(w, kind))
    for (const g of goliathsOf(w, faction))
      if (!isAnchored(g) && g.goliath!.queue.some((q) => q.kind === kind))
        out.push({ id: g.id, queue: g.goliath!.queue, goliath: g });
  return out;
}

/** Most units producer `p` queues of `kind` (a Gantry: GOLIATH.queueMax). */
export const producerCap = (kind: UnitKind): number => queueCap(kind);

/** A producer's queue: a building's, or an (own) Goliath's training queue. */
function queueOf(w: World, faction: Faction, id: number): QueueItem[] | null {
  const b = w.buildings.get(id);
  if (b) return b.faction === faction ? b.queue : null;
  return goliathTrainer(w, id, faction)?.goliath!.queue ?? null;
}

/** Cancel the most recently queued unit of this kind (refunded what it cost). */
export function cancelProduce(
  w: World,
  faction: Faction,
  buildingId: number,
  kind: UnitKind,
): void {
  const queue = queueOf(w, faction, buildingId);
  if (!queue) return;
  for (let i = queue.length - 1; i >= 0; i--)
    if (queue[i]!.kind === kind) {
      const [q] = queue.splice(i, 1);
      w.factions[faction].scrap += paidFor(q!);
      return;
    }
}

export function setRally(
  w: World,
  faction: Faction,
  buildingId: number,
  x: number,
  y: number,
): void {
  const b = w.buildings.get(buildingId);
  if (b) {
    if (b.faction === faction) b.rally = { x, y };
    return;
  }
  const g = goliathTrainer(w, buildingId, faction);
  if (g) g.goliath!.rally = { x, y };
}
