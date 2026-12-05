import { BUILDINGS, ECONOMY, TERRAIN, TICK_RATE } from "../balance";
import { inGoliathRing, overlapsGoliath } from "../goliath";
import { blocksObjective } from "../objectives";
import { type BuildingKind, type Faction, type World } from "../types";
import {
  buildingAtTile,
  distToBuilding,
  domainOf,
  inBounds,
  removeBuilding,
  spawnBuilding,
  terrainAt,
  invalidatePathsThrough,
  onHomeLand,
} from "../world";
import { rulesOf } from "../rules";
import { paidFor } from "./queues";
import { buildingBlocker } from "./tech";

export function startBuilding(
  w: World,
  faction: Faction,
  kind: BuildingKind,
): void {
  const f = w.factions[faction];
  const stats = BUILDINGS[kind];
  if (f.pending || buildingBlocker(w, faction, kind)) return;
  if (f.scrap < stats.cost) return;
  f.scrap -= stats.cost;
  f.pending = { kind, remaining: stats.buildTime * TICK_RATE, ready: false };
}

export function cancelBuilding(w: World, faction: Faction): void {
  const f = w.factions[faction];
  if (!f.pending) return;
  f.scrap += BUILDINGS[f.pending.kind].cost;
  f.pending = null;
}

export function canPlaceBuilding(
  w: World,
  faction: Faction,
  kind: BuildingKind,
  tx: number,
  ty: number,
): boolean {
  const size = BUILDINGS[kind].size;
  // in an anchored Goliath's build ring (an outpost, anything but an HQ): even out on an island
  const ring = kind !== "hq" && inGoliathRing(w, faction, tx, ty, size);
  for (let dy = 0; dy < size; dy++)
    for (let dx = 0; dx < size; dx++) {
      const x = tx + dx;
      const y = ty + dy;
      if (!inBounds(w, x, y)) return false;
      if (!TERRAIN[terrainAt(w, x, y)].buildable) return false;
      if (buildingAtTile(w, x, y)) return false;
      if (!ring && !onHomeLand(w, faction, x, y)) return false; // never out on an island (or across the sea)
    }
  // no ground unit parked inside the footprint, and no Goliath's body over it
  for (const u of w.units.values())
    if (
      domainOf(u) === "ground" &&
      u.x >= tx &&
      u.x < tx + size &&
      u.y >= ty &&
      u.y < ty + size
    )
      return false;
  if (overlapsGoliath(w, tx, ty, size)) return false;
  if (blocksObjective(w, tx, ty, size)) return false; // Uplink platforms and crates stay open ground
  // within build radius of a friendly building (outposts don't count), or in a Goliath's ring
  return ring || inBaseRange(w, faction, tx + size / 2, ty + size / 2);
}

/**
 * Is a footprint centred at (cx, cy) within build radius of `faction`'s base:
 * any of its buildings except outposts (which never count as base)?
 */
export function inBaseRange(
  w: World,
  faction: Faction,
  cx: number,
  cy: number,
): boolean {
  for (const b of w.buildings.values())
    if (
      b.faction === faction &&
      !b.outpost &&
      distToBuilding(b, cx, cy) <= ECONOMY.buildRadius
    )
      return true;
  return false;
}

export function placeBuilding(
  w: World,
  faction: Faction,
  tx: number,
  ty: number,
): void {
  const f = w.factions[faction];
  if (!f.pending || !f.pending.ready) return;
  if (!canPlaceBuilding(w, faction, f.pending.kind, tx, ty)) return;
  const size = BUILDINGS[f.pending.kind].size;
  // out of base range, so in a Goliath's build ring: an outpost (decided now, for good)
  const outpost = !inBaseRange(w, faction, tx + size / 2, ty + size / 2);
  const b = spawnBuilding(w, f.pending.kind, faction, tx, ty);
  if (outpost) b.outpost = true;
  f.pending = null;
  w.fx.push({ type: "built", faction, id: b.id });
  // paths that ran across the new footprint must re-plan
  invalidatePathsThrough(w, b);
}

export function sellBuilding(
  w: World,
  faction: Faction,
  buildingId: number,
): void {
  const b = w.buildings.get(buildingId);
  if (!b || b.faction !== faction || b.kind === "hq") return;
  const stats = BUILDINGS[b.kind];
  // refund scales with remaining health, plus anything still in its queue
  const refund = stats.cost * ECONOMY.sellRefund * (b.hp / stats.hp);
  const queued = b.queue.reduce((s, q) => s + paidFor(q), 0);
  w.factions[faction].scrap += Math.floor(refund + queued);
  w.fx.push({ type: "sold", id: b.id });
  removeBuilding(w, b);
}

export function tickConstruction(w: World): void {
  for (const f of Object.values(w.factions)) {
    if (!f.pending || f.pending.ready) continue;
    if ((f.pending.remaining -= rulesOf(w).buildSpeed) <= 0)
      f.pending.ready = true;
  }
}
