import { UNITS } from "../balance";
import { type Faction, type UnitKind, type World } from "../types";
import { inBounds, moveClassOf, passable, onHomeLand } from "../world";

/** A producer's footprint (a building's, or the ground an anchored Goliath stands on). */
interface Footprint {
  tx: number;
  ty: number;
  size: number;
  faction: Faction;
}

/**
 * Where a unit made at footprint `b` rolls out: the nearest free tile around
 * it, the back of the base first. `homeOnly`: on an island map, only land
 * joined to the side's HQ (a building's spawn); a Goliath trains anywhere.
 */
export function findSpawnSpot(
  w: World,
  b: Footprint,
  kind: UnitKind,
  homeOnly = true,
): { x: number; y: number } {
  const size = b.size;
  const mc = moveClassOf(kind);
  // Prefer the back of the base (blue: the south side, where the bay doors
  // face on the art), then ring out. Searched in the side's own frame — red
  // plays the map rotated 180°, so its "south" is north and its scan order
  // runs backwards — or red's units would roll out toward the enemy and
  // blue's away from it (part of the old Ashlands red-side bias).
  const flip = b.faction === "red";
  // (a Goliath is too big to step out right at the cradle's edge)
  for (let r = UNITS[kind].radius > 0.6 ? 2 : 1; r <= 4; r++) {
    const ring: { x: number; y: number; pref: number }[] = [];
    for (let i = -r; i <= size + r - 1; i++)
      for (let j = -r; j <= size + r - 1; j++) {
        const dy = flip ? size - 1 - i : i;
        const dx = flip ? size - 1 - j : j;
        if (
          Math.max(
            dx < 0 ? -dx : dx - size + 1,
            dy < 0 ? -dy : dy - size + 1,
          ) !== r
        )
          continue;
        const tx = Math.floor(b.tx) + dx;
        const ty = Math.floor(b.ty) + dy;
        if (!inBounds(w, tx, ty)) continue;
        if (
          mc !== "air" &&
          (!passable(w, tx, ty, mc) ||
            (homeOnly && !onHomeLand(w, b.faction, tx, ty)))
        )
          continue;
        const back = flip ? dy - (size - 1) : -dy; // own-frame "south" first
        ring.push({
          x: tx + 0.5,
          y: ty + 0.5,
          pref: back + Math.abs(dx - (size - 1) / 2) * 0.5,
        });
      }
    ring.sort((p, q) => p.pref - q.pref);
    if (ring[0]) return { x: ring[0].x, y: ring[0].y };
  }
  // (boxed in: by the bay doors, but never off the map)
  return {
    x: b.tx + size / 2,
    y: Math.min(
      w.height - 0.5,
      Math.max(0.5, flip ? b.ty + size + 1 : b.ty - 1),
    ),
  };
}
