import type * as THREE from "three";
import { col, fbm2, lerp, rnd, sstep } from "../core/shared.js";
import { WATER_Y, pip, polyBounds } from "../core/physics.js";
import { longFieldK, wFields } from "../core/terrain/layout.js";
import { wDowns, wFen, wGloam } from "../core/terrain/natural-height.js";
import { inWorld, mountainH, terrainH } from "../core/terrain/height-cache.js";
import { BUILDINGS } from "../core/geometry/building-state.js";
import type { GeomBuildingBounds } from "./types.js";
import { NO_GRASS, PLAZA } from "../registry/scene.js";
import { inMouth, pathInfo, rockiness, slopeAt } from "./ground.js";

let _bbx: GeomBuildingBounds | null = null;
export function inBuilding(x: number, z: number) {
  if (!_bbx || _bbx.n !== BUILDINGS.length) {
    const list: GeomBuildingBounds["list"] = [];
    for (const b of BUILDINGS) {
      const fp = b.footprint;
      if (!fp) continue;
      const o = { fp, minx: 0, maxx: 0, minz: 0, maxz: 0 };
      polyBounds(o, fp);
      list.push(o);
    }
    _bbx = { n: BUILDINGS.length, list };
  }
  const bounds = _bbx;
  for (const o of bounds.list)
    if (
      x >= o.minx &&
      x <= o.maxx &&
      z >= o.minz &&
      z <= o.maxz &&
      pip(o.fp, x, z)
    )
      return true;
  return false;
}
export function grassBlocked(x: number, z: number) {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.3) return true;
  if (!inWorld(x, z)) return true;
  if (pathInfo(x, z) > 0.35) return true;
  if (terrainH(x, z) < WATER_Y + 0.05) return true;
  if (mountainH(x, z) > 0.2 && rockiness(x, z, slopeAt(x, z)) > 0.35)
    return true;
  if (inMouth(x, z) || longFieldK(x, z) > 0.4) return true;
  if (inBuilding(x, z)) return true;
  for (const c of NO_GRASS)
    if (
      Math.abs(x - c.x) < c.r &&
      Math.abs(z - c.z) < c.r &&
      Math.hypot(x - c.x, z - c.z) < c.r
    )
      return true;
  return false;
}
// how thick the grass grows, and what colour it takes, across the regions
export function grassDensity(x: number, z: number) {
  const r = Math.hypot(x, z);
  let d = r < 60 ? 1.0 : lerp(1.0, 0.5, sstep(60, 80, r));
  if (r > 50) {
    d = lerp(d, 0.42, wFields(x, z));
    d = lerp(d, 0.8, wDowns(x, z));
    d = lerp(d, 0.16, wGloam(x, z));
    d = lerp(d, 0.7, wFen(x, z));
  }
  return d;
}
const GRASS_TINT = {
  fields: col(0xd8c070),
  downs: col(0xe0c878),
  gloam: col(0x6a6688),
  fen: col(0x9aa060),
};
export function grassTint(x: number, z: number, c: THREE.Color) {
  const g = fbm2(x * 0.045, z * 0.045);
  c.setRGB(1, 1, 1).lerp(col(0xd8c070), sstep(0.45, 0.8, g) * 0.6);
  if (Math.hypot(x, z) > 50) {
    const wf = wFields(x, z),
      wd = wDowns(x, z),
      wg = wGloam(x, z),
      wfn = wFen(x, z);
    if (wf > 0) c.lerp(GRASS_TINT.fields, wf * 0.45);
    if (wd > 0) c.lerp(GRASS_TINT.downs, wd * 0.6);
    if (wg > 0) c.lerp(GRASS_TINT.gloam, wg * 0.75);
    if (wfn > 0) c.lerp(GRASS_TINT.fen, wfn * 0.6);
  }
  return c.multiplyScalar(rnd(0.85, 1.1));
}
// grass & flowers in 32 m tiles of instanced clumps (each tile frustum-culls on its own, and can be regrown)

export function setBbx(value: typeof _bbx): void {
  _bbx = value;
}
