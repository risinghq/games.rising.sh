// ---- axis-aligned bounds on the ground plane -----------------------------------------------------
import type { EditorBounds, EditorPoint } from "../types.js";
import { FAR_AWAY } from "./ground.js";

export function boundsAround(x: number, z: number, r: number): EditorBounds {
  return { x0: x - r, x1: x + r, z0: z - r, z1: z + r };
}

export function boundsPts(pts: EditorPoint[], pad: number): EditorBounds {
  let x0 = FAR_AWAY;
  let x1 = -FAR_AWAY;
  let z0 = FAR_AWAY;
  let z1 = -FAR_AWAY;
  for (const [x, z] of pts) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return { x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad };
}

export function bUnion(
  a: EditorBounds | null,
  b: EditorBounds | null,
): EditorBounds | null {
  if (!a) return b ? { ...b } : null;
  if (!b) return a;
  return {
    x0: Math.min(a.x0, b.x0),
    x1: Math.max(a.x1, b.x1),
    z0: Math.min(a.z0, b.z0),
    z1: Math.max(a.z1, b.z1),
  };
}

export const bHit = (a: EditorBounds | null, b: EditorBounds | null): boolean =>
  !!(a && b && a.x0 <= b.x1 && a.x1 >= b.x0 && a.z0 <= b.z1 && a.z1 >= b.z0);
