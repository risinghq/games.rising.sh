import { OBJECTIVES } from "../../balance";
import { dropPoint } from "../../transport";
import type { Faction, World } from "../../types";
import { dist } from "../../world";
import type { Island } from "./islands";
import { footRegion } from "./islands";
import type { Point } from "./memo";
import { AIRLIFT } from "./tuning";

/**
 * Where a lift sets its squads down on a relay's island: inside the zone a
 * little short of the relay on our side (two sides racing for one relay land
 * apart and fight for it, rather than on each other's heads), snapped to
 * ground squads can stand on (dropPoint) — and it must be the relay's
 * island, not a shore or another island nearby. Null when there's no such spot.
 */
export function landingSpot(
  w: World,
  faction: Faction,
  it: Island,
  hqC: Point,
): Point | null {
  const l = it.l;
  const d = Math.max(0.01, dist(l.x, l.y, hqC.x, hqC.y));
  const short = AIRLIFT.landShort;
  for (const aim of [
    {
      x: l.x + ((hqC.x - l.x) / d) * short,
      y: l.y + ((hqC.y - l.y) / d) * short,
    },
    { x: l.x, y: l.y },
  ]) {
    const at = dropPoint(w, faction, aim.x, aim.y);
    if (
      at &&
      footRegion(w, at) === it.region &&
      dist(at.x, at.y, l.x, l.y) <= OBJECTIVES.uplink.radius - 0.5
    )
      return at;
  }
  return null;
}

/** Where our Condors wait at home: just behind the HQ, away from the enemy, over ground squads can walk up to. */
export function homeSpot(w: World, faction: Faction, hqC: Point): Point {
  const enemyGuess = { x: w.width - hqC.x, y: w.height - hqC.y };
  const back = Math.max(1, dist(hqC.x, hqC.y, enemyGuess.x, enemyGuess.y));
  const behind = {
    x: hqC.x - ((enemyGuess.x - hqC.x) / back) * 2.5,
    y: hqC.y - ((enemyGuess.y - hqC.y) / back) * 2.5,
  };
  return dropPoint(w, faction, behind.x, behind.y) ?? behind;
}
