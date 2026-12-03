// Where the ground is: the tile's edges, its sandy paths and road, and the height of land, beach and dock.
import { clamp, type V3 } from '../kit.js';
import { ROAD } from '../../sim/layout.js';
import type { XZ } from './stage.js';

export const LAND_E = 8.5, SHORE_E = 11.5;

// Visual paths (sandy strips on the tile); the walkable graph lives in sim/layout.js. The lane itself is a one-way road
// (ROAD, drawn as packed earth, two lanes wide) with its footpath on the stand's side; at its end it bends north up the
// beach.
const WALK = ROAD.walk;
const PATHS: XZ[][] = [
  [[-20, WALK], [7.9, WALK]],                                           // the lane's footpath, to the patch's east path
  [[-10.6, WALK], [-10.6, 14.4], [7.4, 14.4], [7.4, WALK]],            // around the patch
  [[-14, WALK], [-14, -11]],                                            // barn
  [[4.3, WALK], [4.3, -7.6]],                                           // corn maze
  [[-6.25, -2.2], [-6.25, -5.75], [-5, -6.4]],                         // farm stand, through its little gate
  [[-15.5, WALK], [-15.5, 4.6]],                                        // to the giant
  [[-18.6, 4.6], [-12.4, 4.6], [-12.4, 13.4], [-18.6, 13.4], [-18.6, 4.6]], // around the giant
  [[-15.5, 13.4], [-15.5, 15.5]],                                       // to the weigh station
];

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Distance to the nearest sandy path. */
export function pathDist(x: number, z: number) {
  let d = 1e9;
  for (const p of PATHS) {
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      if (a && b) d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]));
    }
  }
  return d;
}

// The road: both lanes from Marlene along the patch, and their bends at the lane's end up onto the sand (the beach road
// beyond is ruts). Each bend is [z, east end of its straight, radius].
const RZ = ROAD.z, RS = ROAD.zStand;
export const BENDS: V3[] = [[RZ, ...ROAD.bend.patch], [RS, ...ROAD.bend.stand]];
export const onRoad = (x: number, z: number) => (x > -20 && x <= ROAD.bend.stand[0] && z > RS - 0.5 && z < RZ + 0.45)
  || (x > ROAD.bend.stand[0] && x < LAND_E && BENDS.some(([z0, e, r]) => (x <= e ? Math.abs(z - z0) < 0.47
    : z < z0 + 0.45 && Math.abs(Math.hypot(x - e, z - (z0 - r)) - r) < 0.47)));

/** Ground height: flat land, sloping beach, the dock. */
export function heightAt(x: number, z: number) {
  if (x <= LAND_E) return 0;
  let y = -Math.min(x - LAND_E, 3) / 3 * 1.23;
  if (z > 5.45 && z < 6.55 && x > 9.6 && x < 16.4) y = Math.max(y, -0.3);
  return y;
}
