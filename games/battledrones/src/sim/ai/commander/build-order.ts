import { BUILDINGS, ECONOMY, GOLIATH } from "../../balance";
import { buildingBlocker, canPlaceBuilding } from "../../economy";
import { findPath } from "../../movement";
import { bannedBy, infantryArmy } from "../../rules";
import { flysGivenCondor } from "../condor";
import { airliftActive } from "../airlift";
import { distToFootprint, goliathsOf, isAnchored } from "../../goliath";
import type { Building, BuildingKind, Faction, World } from "../../types";
import {
  buildingCenter,
  dist,
  hqOf,
  isResource,
  nearestDropOff,
  sideFrame,
  tileIndex,
} from "../../world";
import type { AiState } from "./strategy";

/**
 * First entry of the build order (plus reactive SAMs) not yet satisfied.
 * `gantry` (ai/goliath.ts wantGantry): a Gantry after the build order, with
 * whatever it still needs of its four prerequisites first. Outposts (built
 * in a Goliath's ring, far from base) don't count toward the base's order.
 */
export function nextBuilding(
  w: World,
  faction: Faction,
  myBuildings: Building[],
  s: AiState,
  gantry = false,
  fits?: (kind: BuildingKind) => boolean,
): BuildingKind | null {
  const have = new Map<BuildingKind, number>();
  // (with no HQ every building is an outpost: then they're the base)
  const hasHq = !!hqOf(w, faction);
  for (const b of myBuildings)
    if (!b.outpost || !hasHq) have.set(b.kind, (have.get(b.kind) ?? 0) + 1);
  // Infantry War: an Assembly Bay wherever the plan says Fab Plant
  const infantryWar = infantryArmy(w, faction);
  const order = s.strategy.buildOrder.map((k): BuildingKind =>
    infantryWar && k === "fab-plant" ? "assembly-bay" : k,
  );
  // Last Stand: static defences earn their keep against endless waves
  if (w.survival)
    order.push("turret", "sam-site", "turret", "turret", "sam-site", "turret");
  for (let i = 0; i < s.extraSams; i++)
    order.splice(Math.min(order.length, 2 + i), 0, "sam-site");
  for (let i = 0; i < s.extraTurrets; i++)
    order.splice(Math.min(order.length, 2 + i), 0, "turret");
  // Mastodons (or Hornets) seen, or a Condor to fill (Airborne): an Assembly Bay, early in the queue
  if (
    ((s.strategy.bayVsArmour && s.seenHeavy >= 2) ||
      flysGivenCondor(w, faction, s)) &&
    !order.includes("assembly-bay")
  )
    order.splice(Math.min(order.length, 3), 0, "assembly-bay");
  // island relays (ai/airlift/): squads hold them, so the Assembly Bay comes
  // second; and an Airpad by third, for more Condors and the air that clears
  // islands — and a second one by sixth (the islands' war is fought in the air)
  if (airliftActive(w, faction, s)) {
    (["assembly-bay", "airpad"] as const).forEach((k, slot) => {
      const i = order.indexOf(k);
      if (i >= 0 && i <= slot + 1) return;
      if (i > 0) order.splice(i, 1);
      order.splice(Math.min(order.length, slot + 1), 0, k);
    });
    if (order.filter((k) => k === "airpad").length < 2)
      order.splice(Math.min(order.length, 5), 0, "airpad");
  }
  // the Gantry (and the prerequisites it lacks, all four needed) once the order is through
  if (gantry) {
    for (const k of BUILDINGS.gantry.requiresAll ?? [])
      if (!order.includes(k)) order.push(k);
    order.push("gantry");
  }
  const fabs = order.filter((k) => k === "fab-plant").length;
  const pads = order.filter((k) => k === "airpad").length;
  const noFab = bannedBy(w, "fab-plant", faction) !== null; // Air War mutator (or an op)
  for (let i = 0; i < s.extraProduction; i++) {
    const air =
      s.strategy.airOnly ||
      noFab ||
      (!s.strategy.heavy && pads + (i % 2) <= fabs);
    order.push(infantryWar ? "assembly-bay" : air ? "airpad" : "fab-plant");
  }
  const wanted = new Map<BuildingKind, number>();
  let depotsSkipped = 0;
  for (const kind of order) {
    wanted.set(kind, (wanted.get(kind) ?? 0) + 1);
    if ((have.get(kind) ?? 0) >= wanted.get(kind)!) continue;
    if (kind === "depot" && depotsSkipped < 3) {
      // only worth it if there's a distant field we can actually reach
      const hq = hqOf(w, faction);
      if (!hq || !depotSite(w, faction, buildingCenter(hq))) {
        depotsSkipped++;
        continue;
      }
    }
    if (buildingBlocker(w, faction, kind)) continue;
    if (fits && !fits(kind)) continue; // (no room for it in any ring: the next thing that fits)
    return kind;
  }
  return null;
}

/** A spot for a forward depot next to a field far from existing drop-offs. */
export function depotSite(
  w: World,
  faction: Faction,
  hqC: { x: number; y: number },
): { spot: { tx: number; ty: number } } | null {
  const fr = sideFrame(w, faction); // scanned in the side's own frame (mirror-fair ties)
  let best: { x: number; y: number; d: number } | null = null;
  for (let fy = 0; fy < w.height; fy++)
    for (let fx = 0; fx < w.width; fx++) {
      const [tx, ty] = fr.tile(fx, fy, 1);
      if (!isResource(w, tileIndex(w, tx, ty))) continue;
      const drop = nearestDropOff(w, faction, tx + 0.5, ty + 0.5);
      if (!drop) continue;
      const dc = buildingCenter(drop);
      if (dist(tx + 0.5, ty + 0.5, dc.x, dc.y) < 9) continue; // already served
      const d = dist(tx + 0.5, ty + 0.5, hqC.x, hqC.y);
      if (!best || d < best.d) best = { x: tx + 0.5, y: ty + 0.5, d };
    }
  if (!best || best.d > 24) return null;
  const spot = findPlacementSpot(w, faction, "depot", best);
  if (!spot || dist(spot.tx + 1, spot.ty + 1, best.x, best.y) > 5) return null;
  // reachable by ground from just behind the HQ (in the side's own frame)
  const [bx, by] = fr.vec(0, 2.5);
  if (!findPath(w, hqC.x + bx, hqC.y + by, best.x, best.y, "ground", faction))
    return null;
  return { spot };
}

/** Closest placeable spot to `anchor` within build range of our base. */
export function findPlacementSpot(
  w: World,
  faction: Faction,
  kind: BuildingKind,
  anchor: { x: number; y: number },
): { tx: number; ty: number } | null {
  const size = BUILDINGS[kind].size;
  // candidates are generated and compared in the side's own frame, so ties
  // (common: spots equidistant from the HQ) resolve as mirror images
  const fr = sideFrame(w, faction);
  const a = fr.toFrame(anchor);
  let best: { tx: number; ty: number } | null = null;
  let bestD = Infinity;
  // round every building of the base (outposts never give build range) and every dug-in Goliath's ring
  const centres: { c: { x: number; y: number }; r: number }[] = [];
  for (const b of w.buildings.values())
    if (b.faction === faction && !b.outpost)
      centres.push({ c: buildingCenter(b), r: ECONOMY.buildRadius + 2 });
  const dugIn = goliathsOf(w, faction).filter(isAnchored);
  if (kind !== "hq")
    for (const g of dugIn)
      centres.push({ c: g, r: Math.ceil(GOLIATH.buildRing + size) });
  /** A tile's lane round a dug-in Goliath's feet stays open (it walks out again once packed up). */
  const atFeet = (tx: number, ty: number) =>
    dugIn.some(
      (g) =>
        distToFootprint(tx, ty, size, g.x, g.y) < GOLIATH.footprint / 2 + 1,
    );
  for (const { c: at, r } of centres) {
    const c = fr.toFrame(at);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const fx = Math.round(c.x + dx - size / 2);
        const fy = Math.round(c.y + dy - size / 2);
        const d = dist(fx + size / 2, fy + size / 2, a.x, a.y);
        if (d >= bestD) continue;
        const [tx, ty] = fr.tile(fx, fy, size);
        if (!canPlaceBuilding(w, faction, kind, tx, ty)) continue;
        // keep a lane open: don't wall the HQ in with production buildings
        if (size > 1 && tooCramped(w, tx, ty, size)) continue;
        if (dugIn.length > 0 && atFeet(tx, ty)) continue;
        best = { tx, ty };
        bestD = d;
      }
  }
  return best;
}

/** Would a building here leave no free tile along any side (walling in)? */
function tooCramped(w: World, tx: number, ty: number, size: number): boolean {
  let free = 0;
  for (let i = -1; i <= size; i++)
    for (const [x, y] of [
      [tx + i, ty - 1],
      [tx + i, ty + size],
      [tx - 1, ty + i],
      [tx + size, ty + i],
    ] as [number, number][]) {
      if (x < 0 || y < 0 || x >= w.width || y >= w.height) continue;
      if (w.occupancy[y * w.width + x] === 0) free++;
    }
  return free < (size + 2) * 2;
}
