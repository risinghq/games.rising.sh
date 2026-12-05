// ---- regions: which region a point belongs to ------------------------------------------------------------------------------------
import { pip } from "../../core/physics.js";
import type { RegionUnderRegion } from "../state.js";
import { UGR } from "../state.js";
import { ugFloorAt } from "./shapes.js";

const UG_NEIGHBOUR_FLOOR_TOLERANCE = 0.8,
  UG_STANDING_TOLERANCE = 1.7,
  UG_ROOM_PREFERENCE_PER_LIFT = 8;

function insideBounds(r: RegionUnderRegion, x: number, z: number) {
  return x >= r.minx && x <= r.maxx && z >= r.minz && z <= r.maxz;
}

// The region that covers (x, z) at about the floor height yRef, other than `except`. A wall edge
// that lies inside such a region is not a wall.
export function ugInside(
  x: number,
  z: number,
  yRef: number,
  except: RegionUnderRegion,
) {
  for (const r of UGR) {
    if (r === except || r.portal === false || !insideBounds(r, x, z)) continue;
    if (!pip(r.pts, x, z)) continue;
    if (Math.abs(ugFloorAt(r, x, z) - yRef) < UG_NEIGHBOUR_FLOOR_TOLERANCE)
      return r;
  }
  return null;
}

// The region a character at (x, y, z) is standing in: the one whose floor is nearest to y.
export function ugRegionAt(
  x: number,
  z: number,
  y: number,
  tol = UG_STANDING_TOLERANCE,
) {
  let best: RegionUnderRegion | null = null,
    bestDist = tol;
  for (const r of UGR) {
    if (r.portal || !insideBounds(r, x, z) || !pip(r.pts, x, z)) continue;
    // rooms win over the corridor ends poking into them
    const d =
      Math.abs(y - ugFloorAt(r, x, z)) -
      (r.lift || 0) * UG_ROOM_PREFERENCE_PER_LIFT;
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}
