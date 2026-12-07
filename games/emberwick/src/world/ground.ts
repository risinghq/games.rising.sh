import * as THREE from "three";
import { clamp, col, fbm2, lerp, sstep } from "../core/shared.js";
import { polyBounds } from "../core/physics.js";
import { MOUTH, WORLD, longFieldK, wFields } from "../core/terrain/layout.js";
import {
  segDist,
  wDowns,
  wFen,
  wGloam,
} from "../core/terrain/natural-height.js";
import { mountainH, terrainH } from "../core/terrain/height-cache.js";
import type { GeomVec2 } from "../props/context.js";
import type { GeomPath } from "./types.js";
import { PATHS, PLAZA } from "../registry/scene.js";

// ---- paths & ground colour ---------------------------------------------------
export function pathInfo(x: number, z: number) {
  let m = 0;
  for (const p of PATHS) {
    if (x < p.minx || x > p.maxx || z < p.minz || z > p.maxz) continue;
    for (let i = 0; i < p.pts.length - 1; i++) {
      const d = segDist(x, z, p.pts[i]!, p.pts[i + 1]!);
      m = Math.max(m, 1 - sstep(p.w / 2 - 0.55, p.w / 2 + 0.5, d));
    }
  }
  return m;
}
export function addPath(w: number, pts: GeomVec2[]) {
  const p: GeomPath = { w, pts, minx: 0, maxx: 0, minz: 0, maxz: 0 };
  polyBounds(p, pts);
  p.minx -= w + 2;
  p.maxx += w + 2;
  p.minz -= w + 2;
  p.maxz += w + 2;
  PATHS.push(p);
}
const GC = {
  lush: col(0x5a8a34),
  dry: col(0x8d9a43),
  gold: col(0xb39a45),
  forest: col(0x3f5f2a),
  dirt: col(0x9b7b52),
  dirtDark: col(0x6e5638),
  mud: col(0x6f6142),
  sand: col(0xa48f66),
  rock: col(0x8a847b),
  rockDark: col(0x5f5a53),
  rockWarm: col(0x94806a),
  moss: col(0x617238),
  scree: col(0xa29b8f),
  snow: col(0xe9edf2),
  farm: col(0x6c9236),
  fen: col(0x4a6230),
  fenMud: col(0x4c4430),
  reed: col(0x9a8a4a),
  downs: col(0x9aa64e),
  chalk: col(0xcfc6a8),
  gloam: col(0x2a3a22),
  gloamLeaf: col(0x4a3426),
  gloamPurple: col(0x372d42),
  stubble: col(0xc6ae66),
  stubbleDark: col(0x9c8648),
};
export function slopeAt(x: number, z: number, e = 0.6) {
  const dx = terrainH(x + e, z) - terrainH(x - e, z),
    dz = terrainH(x, z + e) - terrainH(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}
// 0 = grass, 1 = bare rock (cliffs, the mountain, the cave mouth)
export function rockiness(x: number, z: number, slope: number) {
  const mt = mountainH(x, z);
  if (mt < 0.05 && slope < 0.9) return 0;
  return clamp(
    sstep(0.5, 0.95, slope) * sstep(0.05, 1.2, mt) +
      sstep(1.1, 1.8, slope) +
      sstep(9, 22, mt) * 0.55 * sstep(0.2, 0.5, slope),
    0,
    1,
  );
}
export function inMouth(x: number, z: number) {
  return Math.abs(x - MOUTH.x) < 3.4 && z < MOUTH.z + 1.4 && z > MOUTH.z - 4.6;
}
const _gcT = new THREE.Color();
export function groundColor(
  x: number,
  z: number,
  h: number,
  pm: ReturnType<typeof pathInfo>,
  slope = slopeAt(x, z),
) {
  const n1 = fbm2(x * 0.045, z * 0.045),
    n2 = fbm2(x * 0.18 + 7, z * 0.18 - 3);
  const c = GC.lush.clone().lerp(GC.dry, sstep(0.42, 0.72, n1));
  c.lerp(GC.gold, sstep(0.55, 0.85, n2) * 0.55);
  const r = Math.hypot(x, z);
  let wfn = 0;
  if (r > 48) {
    // the far country takes on the colours of its region
    const wf = wFields(x, z),
      wd = wDowns(x, z),
      wg = wGloam(x, z);
    wfn = wFen(x, z);
    if (wf > 0)
      c.lerp(
        _gcT.copy(GC.farm).lerp(GC.gold, sstep(0.5, 0.8, n1) * 0.55),
        wf * 0.55,
      );
    if (wd > 0)
      c.lerp(
        _gcT.copy(GC.downs).lerp(GC.gold, sstep(0.45, 0.75, n2) * 0.5),
        wd * 0.8,
      );
    if (wg > 0)
      c.lerp(
        _gcT
          .copy(GC.gloam)
          .lerp(GC.gloamPurple, sstep(0.45, 0.75, n1))
          .lerp(GC.gloamLeaf, sstep(0.55, 0.8, n2) * 0.6),
        wg * 0.9,
      );
    if (wfn > 0)
      c.lerp(
        _gcT.copy(GC.fen).lerp(GC.reed, sstep(0.55, 0.8, n2) * 0.5),
        wfn * 0.85,
      );
    const lf = longFieldK(x, z);
    if (lf > 0)
      c.lerp(
        Math.sin((x + z * 0.12) * 1.7) > 0 ? GC.stubble : GC.stubbleDark,
        lf * 0.9,
      );
    const rw = Math.hypot(x - WORLD.cx, z - WORLD.cz);
    c.lerp(GC.forest, sstep(140, 165, rw) * 0.55);
  }
  if (h < 0.15) c.lerp(wfn > 0.3 ? GC.fenMud : GC.sand, sstep(0.15, -0.35, h));
  if (h < -0.35) c.lerp(GC.mud, sstep(-0.35, -1.0, h));
  if (pm > 0) {
    const chalkK = wDowns(x, z);
    c.lerp(
      n2 > 0.5 ? GC.dirt : _gcT.copy(GC.dirtDark).lerp(GC.dirt, 0.6),
      pm * 0.92 * (1 - chalkK * 0.5),
    );
    if (chalkK > 0) c.lerp(GC.chalk, pm * chalkK * 0.8);
  }
  const pdd = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  if (pdd < PLAZA.r + 1.5)
    c.lerp(GC.dirtDark, sstep(PLAZA.r + 1.5, PLAZA.r, pdd));
  // the mountain: scree at the foot, banded rock faces, mossy ledges, a dusting of snow up high
  const mt = mountainH(x, z);
  if (mt > 0.02 || slope > 0.9) {
    const rk = rockiness(x, z, slope),
      n3 = fbm2(x * 0.3 + 2, z * 0.3 - 5, 2);
    const rc = GC.rock
      .clone()
      .lerp(GC.rockWarm, sstep(0.35, 0.7, n2))
      .lerp(
        GC.rockDark,
        sstep(0.45, 0.8, n3) * 0.6 + sstep(1.2, 2.2, slope) * 0.3,
      );
    rc.multiplyScalar(0.86 + 0.28 * (Math.sin(h * 2.3 + n1 * 6) * 0.5 + 0.5)); // strata
    if (mt > 0.3 && mt < 6 && slope < 0.75)
      c.lerp(GC.scree, sstep(0.3, 1.5, mt) * (1 - sstep(3, 6, mt)) * 0.7);
    if (mt > 4 && slope < 0.5) c.lerp(GC.moss, 0.35);
    c.lerp(rc, rk);
    if (h > 33 && slope < 0.75)
      c.lerp(GC.snow, sstep(33, 40, h) * (1 - sstep(0.45, 0.75, slope)));
  }
  if (inMouth(x, z))
    c.multiplyScalar(
      lerp(
        1,
        0.22,
        sstep(MOUTH.z + 1.4, MOUTH.z - 1.2, z) *
          (1 - sstep(2.0, 3.4, Math.abs(x - MOUTH.x))),
      ),
    );
  return c;
}
