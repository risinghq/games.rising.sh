// Outposts in an anchored Goliath's ring.
import { BUILDINGS, GOLIATH, TICK_RATE } from "../../balance";
import { canPlaceBuilding } from "../../economy";
import { distToFootprint, isAnchored } from "../../goliath";
import { bannedBy } from "../../rules";
import {
  type Building,
  type BuildingKind,
  type Faction,
  type Unit,
  type World,
} from "../../types";
import { dist, sideFrame } from "../../world";
import type { AiState } from "../commander";
import { incomeRate } from "./economy";
import { fieldLeft } from "./fields";
import { memos, type P, type Site } from "./memory";
import { GOLIATH_AI } from "./tuning";

/** Own buildings within `r` of a point. */
export function ownBuildingsNear(
  w: World,
  faction: Faction,
  p: P,
  r: number,
): Building[] {
  const out: Building[] = [];
  for (const b of w.buildings.values())
    if (
      b.faction === faction &&
      distToFootprint(b.tx, b.ty, BUILDINGS[b.kind].size, p.x, p.y) <= r
    )
      out.push(b);
  return out;
}

/**
 * The outpost an anchored Goliath wants started now (construction pass,
 * when the slot is free), or null: the personality's list for a field (a
 * Depot only while the field is rich, a SAM only once enemy air is about),
 * a Turret and a SAM at an island relay or a forward post, one every
 * GOLIATH_AI.outpostEvery seconds, never one it can't place.
 */
export function outpostWanted(
  w: World,
  faction: Faction,
  s: AiState,
  scrap: number,
): BuildingKind | null {
  const m = memos.get(s);
  if (!m || w.tick - m.lastOutpost < GOLIATH_AI.outpostEvery * TICK_RATE)
    return null;
  for (const [id, plan] of [...m.plans].sort((a, b) => a[0] - b[0])) {
    const g = w.units.get(id);
    const site = plan.site;
    if (!g || !site || plan.phase !== "hold" || !isAnchored(g)) continue;
    // (the first one goes up whatever; more only on an income, not out of the last of the bank)
    if (plan.outposts.length > 0 && incomeRate(m) < GOLIATH_AI.outpostIncome)
      continue;
    const near = ownBuildingsNear(w, faction, g, GOLIATH_AI.post + 2);
    const list: BuildingKind[] =
      site.kind === "field"
        ? GOLIATH_AI.outposts[s.strategy.name]
        : site.kind === "relay"
          ? ["sam-site", "turret"]
          : ["turret", "sam-site"];
    for (const kind of list) {
      // (each once a stay: one the enemy knocked down here isn't put straight back up under its guns)
      if (near.some((b) => b.kind === kind) || plan.outposts.includes(kind))
        continue;
      if (
        kind === "depot" &&
        (!site.field || fieldLeft(w, site.field, 5) < GOLIATH_AI.depotMin)
      )
        continue;
      if (kind === "sam-site" && s.seenAir < GOLIATH_AI.samAir) continue;
      if (BUILDINGS[kind].cost > scrap || bannedBy(w, kind, faction)) break;
      if (!outpostSpotFor(w, faction, g, site, kind)) continue;
      m.outpost = { kind, goliathId: id };
      m.lastOutpost = w.tick;
      plan.outposts.push(kind);
      return kind;
    }
  }
  return null;
}

/**
 * Where a finished building goes if it was started as an outpost (construction
 * pass, `kind` ready): a spot in its Goliath's ring, or null (not an outpost,
 * or its Goliath has gone: the commander places it as usual).
 */
export function outpostSpot(
  w: World,
  faction: Faction,
  s: AiState,
  kind: BuildingKind,
  enemyHq: P,
): { tx: number; ty: number } | null {
  const m = memos.get(s);
  const o = m?.outpost;
  if (!m || !o || o.kind !== kind) return null;
  m.outpost = null;
  const g = w.units.get(o.goliathId);
  const plan = m.plans.get(o.goliathId);
  if (!g || !plan?.site || !isAnchored(g)) return null;
  return outpostSpotFor(w, faction, g, plan.site, kind, enemyHq);
}

/**
 * A spot for outpost `kind` in anchored Goliath `g`'s ring: a tile's lane
 * left all round its footprint (it walks out again), lanes round the
 * building too (tooCramped), the Depot nearest the field, defences toward
 * the enemy. Searched in the side's own frame.
 */
function outpostSpotFor(
  w: World,
  faction: Faction,
  g: Unit,
  site: Site,
  kind: BuildingKind,
  enemyHq?: P,
): { tx: number; ty: number } | null {
  const size = BUILDINGS[kind].size;
  const fr = sideFrame(w, faction);
  const G = fr.toFrame(g);
  // the Depot by the field; defences a few tiles out toward the enemy
  const toward = enemyHq ?? { x: w.width - g.x, y: w.height - g.y };
  const k = 3 / Math.max(3, dist(g.x, g.y, toward.x, toward.y));
  const aim: P =
    kind === "depot" && site.field
      ? site.field
      : { x: g.x + (toward.x - g.x) * k, y: g.y + (toward.y - g.y) * k };
  const A = fr.toFrame(aim);
  const R = Math.ceil(GOLIATH.buildRing + size);
  let best: { tx: number; ty: number } | null = null;
  let bestD = Infinity;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const fx = Math.round(G.x + dx - size / 2);
      const fy = Math.round(G.y + dy - size / 2);
      const d = dist(fx + size / 2, fy + size / 2, A.x, A.y);
      if (d >= bestD - 1e-9) continue;
      const [tx, ty] = fr.tile(fx, fy, size);
      const gap = distToFootprint(tx, ty, size, g.x, g.y);
      if (gap > GOLIATH.buildRing || gap < GOLIATH.footprint / 2 + 1) continue; // (a lane round its feet)
      if (!canPlaceBuilding(w, faction, kind, tx, ty)) continue;
      if (size > 1 && cramped(w, tx, ty, size)) continue;
      best = { tx, ty };
      bestD = d;
    }
  return best;
}

/** Would a building here leave no free tile along any side (walling in)? (ai/commander's tooCramped.) */
function cramped(w: World, tx: number, ty: number, size: number): boolean {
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
