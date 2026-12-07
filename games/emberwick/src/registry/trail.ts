// ---- the player's trail: companions and followers walk where the player has been ------------------------------------------
import { lerp } from "../core/shared.js";
import type { ActorTrailPt } from "../systems/particles.js";

const TRAIL_MIN_STEP = 0.22;
const TRAIL_MAX_POINTS = 260;

export const TRAIL: ActorTrailPt[] = [];

export function trailPush(x: number, y: number, z: number) {
  const last = TRAIL[TRAIL.length - 1];
  if (last) {
    const d = Math.hypot(x - last.x, z - last.z, (y - last.y) * 0.6);
    if (d < TRAIL_MIN_STEP) return;
    TRAIL.push({ x, y, z, d: last.d + d });
  } else TRAIL.push({ x, y, z, d: 0 });
  if (TRAIL.length > TRAIL_MAX_POINTS)
    TRAIL.splice(0, TRAIL.length - TRAIL_MAX_POINTS);
}

export function trailAt(dist: number) {
  for (let i = TRAIL.length - 1; i > 0; i--) {
    const a = TRAIL[i - 1]!,
      b = TRAIL[i]!;
    if (a.d <= dist) {
      const t = (dist - a.d) / Math.max(1e-5, b.d - a.d);
      return {
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        z: lerp(a.z, b.z, t),
      };
    }
  }
  return TRAIL[0];
}
