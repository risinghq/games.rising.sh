import type { V3 } from "../util.js";

/** A disc on the ground that scenery keeps clear, so a difference there stays visible. */
export interface ClearZone {
  x: number;
  z: number;
  r: number;
}

export function inClearZone(
  p: InstanceType<typeof V3>,
  zones: readonly ClearZone[],
  margin: number,
): boolean {
  return zones.some((z) => Math.hypot(p.x - z.x, p.z - z.z) < z.r + margin);
}
