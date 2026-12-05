import type { MapDef } from "../maps/def";
import { clearBase } from "../maps/terrain";
import type { UplinkDef } from "../objectives";
import { Terrain, type World } from "../types";
import { newContext, type Facts } from "./context";
import { buildCrossings } from "./crossings";
import { growCover } from "./cover";
import { S } from "./geometry";
import type { Pt } from "../maps/def";
import { layWater, type Layout } from "./layout";
import { measureReach, type Reach } from "./reach";
import { placeResources } from "./resources";
import { layRoads } from "./roads";
import { placeSites, type Sites } from "./sites";

/** Everything a generation pass grew, ready for a MapDef. */
export interface Grown {
  w: World;
  uplinks: UplinkDef[];
  dropSites: Pt[];
  facts: Facts;
  ok: boolean;
}

/**
 * One generation pass on a scratch world: water, crossings, cover, a ground
 * check, resources, roads, then Uplinks and drop sites. A pass whose HQs can't
 * reach each other fails, unless `force` carves them a corridor.
 */
export function grow(
  def: MapDef,
  layout: Layout,
  sub: number,
  force: boolean,
): Grown {
  const ctx = newContext(def, sub);
  const water = layWater(ctx, layout);
  const crossings = buildCrossings(ctx, water);
  growCover(ctx, crossings);
  const reach = measureReach(ctx, force);
  if (!reach)
    return {
      w: ctx.w,
      uplinks: [],
      dropSites: [],
      facts: ctx.facts,
      ok: false,
    };
  const fields = placeResources(ctx, reach, crossings);
  layRoads(ctx, reach, crossings);
  clearBase(ctx.w, def);
  const sites = placeSites(ctx, reach);
  return {
    w: ctx.w,
    uplinks: sites.uplinks,
    dropSites: sites.dropSites,
    facts: ctx.facts,
    ok: isSound(ctx.w, reach, sites, fields) || force,
  };
}

/** The pass's map is playable: HQs connected, every feature present, exact point symmetry. */
function isSound(
  w: World,
  reach: Reach,
  { uplinks, dropSites }: Sites,
  fields: Pt[],
): boolean {
  const g = w.terrain;
  let ok =
    reach.blue[reach.redTile]! >= 0 &&
    uplinks.length > 0 &&
    dropSites.length === 3 &&
    fields.length >= 4;
  const seen = new Set<number>();
  for (let i = 0; i < g.length; i++) {
    seen.add(g[i]!);
    if (g[i] !== g[g.length - 1 - i]) ok = false;
  }
  for (const t of [
    Terrain.Water,
    Terrain.Bridge,
    Terrain.Rock,
    Terrain.Forest,
    Terrain.Scrap,
    Terrain.Crystal,
    Terrain.Road,
  ])
    if (!seen.has(t)) ok = false;
  for (const f of fields.slice(0, 2))
    if (reach.blue[Math.floor(f[1]) * S + Math.floor(f[0])]! < 0) ok = false;
  return ok;
}
