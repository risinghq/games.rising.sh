import type { View } from "../../three/view";

/** A missile or shell leaves a puff of trail every this many tiles (more sparsely as the smoke pool fills). */
const TRAIL_STEP = 0.15;

/**
 * Distance between trail puffs: TRAIL_STEP while the smoke pool has room,
 * up to four times that as it fills, so in a big air fight the contrails
 * thin out instead of evicting the battle and building smoke.
 */
export function trailStep(v: View): number {
  return TRAIL_STEP * (1 + Math.max(0, v.particles.load - 0.5) * 6);
}
