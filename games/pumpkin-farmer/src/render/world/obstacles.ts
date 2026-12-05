// First-person collision: the walker's blocked test (the prototype's OBST plus the tile's edges and buildings).
import type { V3 } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import { mazeWallAt } from "./maze.js";
import {
  BALES,
  GX,
  GZ,
  JACKS,
  LANTERNS,
  POLES,
  sailCorners,
} from "./placements.js";
import type { XZ } from "./stage.js";

// circles: x, z, radius
const OBST: V3[] = [
  ...BALES.map(([x, z]): V3 => [x, z, 0.62]),
  ...PLACES.hives.slice(0, 4).map(([x, z]): V3 => [x, z, 0.6]),
  ...POLES.map(([x, , z]): V3 => [x, z, 0.2]),
  ...JACKS.filter((j) => j[1] === 0).map(([x, , z]): V3 => [x, z, 0.45]),
  ...sailCorners.map(([x, , z]): V3 => [x, z, 0.2]),
  [-3, -6.6, 0.75],
  [-1.6, 6, 0.4],
  [-13.2, 12.4, 0.25],
  [9.6, -1.5, 0.4],
  [-13.4, 17.45, 1.3],
  [-11.6, 16.95, 1.15],
  [-10.4, 16.7, 0.8],
  [-14.9, 15.55, 0.25],
  ...LANTERNS.map(([x, z]): V3 => [x, z, 0.2]),
  [-19.0, -19.0, 0.6],
  [-19.2, 16.4, 0.5],
  [7.4, 18.4, 0.5],
  [-8.6, 18.6, 0.6],
];

export function blocked(x: number, z: number) {
  for (const [ox, oz, r] of OBST)
    if ((x - ox) ** 2 + (z - oz) ** 2 < (r + 0.25) ** 2) return true;
  if (x > -6.8 && x < -3.2 && z > -8.1 && z < -6.8) return true; // farm stand
  if (x < -19.4 || x > 19.4 || z < -19.4 || z > 19.4) return true;
  const onDock = z > 5.55 && z < 6.45 && x < 16.2;
  if (x > 10.3 && !onDock) return true;
  if (x > -17.6 && x < -10.4 && z > -17.1 && z < -10.9) return true; // barn
  if (Math.hypot(x - GX, z - GZ) < 2.6) return true;
  for (const [ox, oz] of [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ] satisfies XZ[])
    if (mazeWallAt(x + ox, z + oz)) return true;
  return false;
}
