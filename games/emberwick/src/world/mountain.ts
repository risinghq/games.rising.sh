import { R, TAU, pick, rnd, sstep, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { sph } from "../core/geometry/primitives.js";
import { addCircW } from "../core/physics.js";
import { MOUTH, WORLD } from "../core/terrain/layout.js";
import { footZ, riverDist } from "../core/terrain/natural_height.js";
import { mountainH, terrainH } from "../core/terrain/height_cache.js";
import { VEG } from "./scene.js";
import { pathInfo, slopeAt } from "./ground.js";
import { tree } from "./trees_and_props.js";

// ---- the mountain: crags on the faces, scree at the foot, pines on the ledges ---------------------
export function buildMountain() {
  B.reset();
  B.to(VEG);
  B.occ = 1;
  B.ground = -1;
  const near = (x: number, z: number, m = 30) =>
    Math.hypot(x - WORLD.cx, z - WORLD.cz) < WORLD.r + m;
  let n = 0;
  for (let i = 0; i < 14000 && n < 430; i++) {
    const x = rnd(-185, 185),
      z = rnd(-182, -38),
      mt = mountainH(x, z);
    if (!near(x, z) || mt < 1.0 || slopeAt(x, z, 0.9) < 0.65) continue;
    if (Math.abs(x - MOUTH.x) < 6.5 && z > MOUTH.z - 7) continue;
    const s = rnd(0.9, 2.2) * (0.75 + sstep(4, 26, mt) * 0.9),
      y = terrainH(x, z);
    sph(
      x,
      y - s * 0.35,
      z,
      s,
      vary(pick([0x8a847b, 0x7d776f, 0x948c80, 0x6f6a63]), 0.07),
      PAT.ROCK,
      {
        det: 1,
        jit: 0.3,
        sy: rnd(0.5, 1.0),
        sx: rnd(0.9, 1.6),
        ry: rnd(0, TAU),
        occ: 1,
      },
    );
    n++;
  }
  for (let i = 0; i < 700; i++) {
    const x = rnd(-180, 180),
      z = footZ(x) + rnd(-1.0, 4.5);
    if (!near(x, z, 0)) continue;
    if (Math.abs(x - MOUTH.x) < 5.5 && z > MOUTH.z - 3) continue;
    if (pathInfo(x, z) > 0.2 || riverDist(x, z) < 7) continue;
    const big = R() < 0.08,
      s = big ? rnd(0.7, 1.3) : rnd(0.12, 0.4),
      y = terrainH(x, z);
    sph(
      x,
      y + (big ? -s * 0.25 : s * 0.12),
      z,
      s,
      vary(pick([0x8a847b, 0x9a948a, 0x7a746c]), 0.1),
      PAT.ROCK,
      {
        det: big ? 1 : 0,
        jit: 0.3,
        sy: 0.65,
        ry: rnd(0, TAU),
        occ: big ? 1 : 0,
      },
    );
    if (big) addCircW(x, z, s * 0.85, y - 1, y + s * 1.2);
  }
  let np = 0;
  for (let i = 0; i < 9000 && np < 190; i++) {
    const x = rnd(-185, 185),
      z = rnd(-182, -42),
      mt = mountainH(x, z);
    if (
      !near(x, z, 10) ||
      mt < 2.0 ||
      terrainH(x, z) > 34 ||
      slopeAt(x, z, 0.8) > 0.42
    )
      continue;
    if (Math.abs(x - MOUTH.x) < 7 && z > MOUTH.z - 9) continue;
    tree(x, z, "pine", rnd(0.75, 1.25));
    np++;
  }
}
