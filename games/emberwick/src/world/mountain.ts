import { R, TAU, pick, rnd, sstep, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { sph } from "../core/geometry/primitives.js";
import { addCircW } from "../core/physics.js";
import { MOUTH, WORLD } from "../core/terrain/layout.js";
import { footZ, riverDist } from "../core/terrain/natural-height.js";
import { mountainH, terrainH } from "../core/terrain/height-cache.js";
import { VEG } from "../registry/scene.js";
import { pathInfo, slopeAt } from "./ground.js";
import { tree } from "./trees-and-props.js";

const CRAG_COLOURS = [0x8a847b, 0x7d776f, 0x948c80, 0x6f6a63];
const SCREE_COLOURS = [0x8a847b, 0x9a948a, 0x7a746c];

/** Whether (x, z) lies within `margin` of the world's rim. */
const nearWorld = (x: number, z: number, margin: number) =>
  Math.hypot(x - WORLD.cx, z - WORLD.cz) < WORLD.r + margin;

/** Whether (x, z) lies in the cave mouth's clear lane, `halfWidth` wide and `depth` in front of it. */
const inMouthLane = (x: number, z: number, halfWidth: number, depth: number) =>
  Math.abs(x - MOUTH.x) < halfWidth && z > MOUTH.z - depth;

export function buildMountain() {
  B.reset();
  B.to(VEG);
  B.occ = 1;
  B.ground = -1;
  scatterCrags();
  scatterScree();
  plantPines();
}

/** Big rocks on the faces, larger the higher they sit. */
function scatterCrags() {
  let placed = 0;
  for (let i = 0; i < 14000 && placed < 430; i++) {
    const x = rnd(-185, 185),
      z = rnd(-182, -38),
      height = mountainH(x, z);
    if (
      !nearWorld(x, z, 30) ||
      height < 1.0 ||
      slopeAt(x, z, 0.9) < 0.65 ||
      inMouthLane(x, z, 6.5, 7)
    )
      continue;
    const size = rnd(0.9, 2.2) * (0.75 + sstep(4, 26, height) * 0.9),
      y = terrainH(x, z);
    sph(x, y - size * 0.35, z, size, vary(pick(CRAG_COLOURS), 0.07), PAT.ROCK, {
      det: 1,
      jit: 0.3,
      sy: rnd(0.5, 1.0),
      sx: rnd(0.9, 1.6),
      ry: rnd(0, TAU),
      occ: 1,
    });
    placed++;
  }
}

/** Loose stones along the foot; the occasional boulder blocks the way. */
function scatterScree() {
  for (let i = 0; i < 700; i++) {
    const x = rnd(-180, 180),
      z = footZ(x) + rnd(-1.0, 4.5);
    if (
      !nearWorld(x, z, 0) ||
      inMouthLane(x, z, 5.5, 3) ||
      pathInfo(x, z) > 0.2 ||
      riverDist(x, z) < 7
    )
      continue;
    const boulder = R() < 0.08,
      size = boulder ? rnd(0.7, 1.3) : rnd(0.12, 0.4),
      y = terrainH(x, z);
    sph(
      x,
      y + (boulder ? -size * 0.25 : size * 0.12),
      z,
      size,
      vary(pick(SCREE_COLOURS), 0.1),
      PAT.ROCK,
      {
        det: boulder ? 1 : 0,
        jit: 0.3,
        sy: 0.65,
        ry: rnd(0, TAU),
        occ: boulder ? 1 : 0,
      },
    );
    if (boulder) addCircW(x, z, size * 0.85, y - 1, y + size * 1.2);
  }
}

/** Pines on the gentler ledges. */
function plantPines() {
  let placed = 0;
  for (let i = 0; i < 9000 && placed < 190; i++) {
    const x = rnd(-185, 185),
      z = rnd(-182, -42);
    if (
      !nearWorld(x, z, 10) ||
      mountainH(x, z) < 2.0 ||
      terrainH(x, z) > 34 ||
      slopeAt(x, z, 0.8) > 0.42 ||
      inMouthLane(x, z, 7, 9)
    )
      continue;
    tree(x, z, "pine", rnd(0.75, 1.25));
    placed++;
  }
}
