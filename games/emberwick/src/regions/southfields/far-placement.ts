// ---- Keeping far-country trees off roads, out of the river, away from buildings ------------------------
import { WATER_Y } from "../../core/physics.js";
import { riverDist, segDist } from "../../core/terrain/natural-height.js";
import { mountainH, terrainH } from "../../core/terrain/height-cache.js";
import { BUILDINGS } from "../../core/geometry/building-state.js";
import { PATHS } from "../../registry/scene.js";
import { slopeAt } from "../../world/ground.js";
import { inBuilding } from "../../world/grass-rules.js";
import type { RegionKeep } from "../region-types-paths.js";

export const FAR_KEEP: RegionKeep[] = []; // {x, z, r}
const FAR_RIVER_CLEARANCE = 8;
const FAR_WATER_MARGIN = 0.15;
const FAR_MAX_MOUNTAIN = 0.8;
const FAR_MAX_SLOPE = 0.6;
const FAR_BUILDING_MARGIN = 3;
const FAR_ROUND_BUILDING_MARGIN = 4;
const FAR_TOWN_RADIUS = 52;

function nearPath(x: number, z: number, r: number) {
  for (const p of PATHS) {
    if (x < p.minx - r || x > p.maxx + r || z < p.minz - r || z > p.maxz + r)
      continue;
    for (let i = 0; i < p.pts.length - 1; i++) {
      if (segDist(x, z, p.pts[i]!, p.pts[i + 1]!) < p.w / 2 + r) return true;
    }
  }
  return false;
}

function nearKeptRegion(x: number, z: number, r: number): boolean {
  return FAR_KEEP.some((k) => {
    const reach = k.r + r;
    return (
      Math.abs(x - k.x) < reach &&
      Math.abs(z - k.z) < reach &&
      Math.hypot(x - k.x, z - k.z) < reach
    );
  });
}

function nearBuilding(x: number, z: number): boolean {
  return BUILDINGS.some((b) => {
    const centre = b.localY(0, 0, 0);
    const reach =
      b.s.R !== undefined
        ? b.s.R + FAR_ROUND_BUILDING_MARGIN
        : Math.hypot(b.s.w, b.s.d) / 2 + FAR_BUILDING_MARGIN;
    return Math.hypot(x - centre.x, z - centre.z) < reach;
  });
}

export function farOk(x: number, z: number, r = 2) {
  if (nearPath(x, z, r + 0.4) || riverDist(x, z) < FAR_RIVER_CLEARANCE)
    return false;
  if (terrainH(x, z) < WATER_Y + FAR_WATER_MARGIN) return false;
  if (mountainH(x, z) > FAR_MAX_MOUNTAIN || slopeAt(x, z) > FAR_MAX_SLOPE)
    return false;
  if (inBuilding(x, z) || nearKeptRegion(x, z, r) || nearBuilding(x, z))
    return false;
  return Math.hypot(x, z) > FAR_TOWN_RADIUS;
}
