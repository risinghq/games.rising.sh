// ---- build context: where the prop being built stands -----------------------------------------------------------------------
import type { FadeGroup } from "../fade_groups.js";
import { terrainH } from "../terrain/height_cache.js";
import type { Building } from "./building_state.js";
import { B } from "./builder.js";

interface GeomCtx {
  b: Building | null;
  f: number;
  grp: FadeGroup | null;
  ug: boolean;
  zone: string | null;
}

export const CTX: GeomCtx = { b: null, f: 0, grp: null, ug: false, zone: null };

// outdoor props sit on the terrain: at the frame depth stored in B.ground a prop's local
// origin is lifted to the ground under it (indoors and inside nested props this is 0)
export function gy(x: number, z: number) {
  if (B.ground < 0 || B.st.length !== B.ground) return 0;
  const p = B.wp(x, 0, z);
  return terrainH(p.x, p.z) - p.y;
}
