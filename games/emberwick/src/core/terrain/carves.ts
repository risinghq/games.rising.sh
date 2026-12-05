// Carves cut regions out of the terrain (stairwells, the cave, the sealed barrow).
// a carve can stop at a height (maxY: whoever walks on the hill above it stays on the hill) and
// can be switched off altogether (when: the barrow stays sealed until its door opens)
import type { CoreVec2 } from "../shared.js";
import type { CoreBounds } from "../physics.js";
import { pip, polyBounds } from "../physics.js";
import { CARVES } from "./layout.js";

export interface CoreCarve extends CoreBounds {
  pts: CoreVec2[];
  maxY?: number;
  when?: () => boolean;
}
export function addCarve(
  pts: CoreVec2[],
  o: { maxY?: number; when?: () => boolean } = {},
): CoreCarve {
  const c: CoreCarve = {
    pts,
    maxY: o.maxY,
    when: o.when,
    minx: Infinity,
    maxx: -Infinity,
    minz: Infinity,
    maxz: -Infinity,
  };
  polyBounds(c, pts);
  CARVES.push(c);
  return c;
}
export function inCarve(
  x: number,
  z: number,
  y?: number,
  always?: boolean,
): boolean {
  for (const c of CARVES) {
    if (x < c.minx || x > c.maxx || z < c.minz || z > c.maxz) continue;
    if (y !== undefined && c.maxY !== undefined && y > c.maxY) continue;
    if (c.when && !always && !c.when()) continue;
    if (pip(c.pts, x, z)) return true;
  }
  return false;
}
