import type { Unit, World, Faction } from "../../types";
import { dist } from "../../world";
import { AA_COVER, aaSources, aaStrengthAt, type Sighting } from "../intel";

/** The anti-air picture (aaSources over `enemies`): is a spot covered, is a straight flight clear of cover? */
export function airspace(
  w: World,
  faction: Faction,
  enemies: readonly Sighting[],
) {
  const sources = aaSources(w, faction, enemies);
  const covered = (x: number, y: number) =>
    aaStrengthAt(sources, x, y) >= AA_COVER;
  const clear = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.ceil(dist(ax, ay, bx, by)));
    for (let i = 1; i <= n; i++)
      if (covered(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n))
        return false;
    return true;
  };
  return { covered, clear };
}

/** A point kept a tile inside the map. */
export const inMap = (w: World, p: { x: number; y: number }) => ({
  x: Math.min(w.width - 1, Math.max(1, p.x)),
  y: Math.min(w.height - 1, Math.max(1, p.y)),
});

/**
 * How Condor `c` gets to `drop` clear of anti-air (`clear`, from airspace):
 * null for straight in, a flank waypoint off to one side of the straight
 * line, or undefined when there's no clear way.
 */
export function route(
  w: World,
  c: Unit,
  drop: { x: number; y: number },
  clear: (ax: number, ay: number, bx: number, by: number) => boolean,
): { x: number; y: number } | null | undefined {
  if (clear(c.x, c.y, drop.x, drop.y)) return null;
  const len = Math.max(0.01, dist(c.x, c.y, drop.x, drop.y));
  const px = -(drop.y - c.y) / len;
  const py = (drop.x - c.x) / len;
  const mx = (c.x + drop.x) / 2;
  const my = (c.y + drop.y) / 2;
  for (const k of [6, -6, 10, -10, 14, -14]) {
    const wp = inMap(w, { x: mx + px * k, y: my + py * k });
    if (clear(c.x, c.y, wp.x, wp.y) && clear(wp.x, wp.y, drop.x, drop.y))
      return wp;
  }
  return undefined;
}
