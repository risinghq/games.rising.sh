// ---- underground props: cobwebs, rock, crystals and mushrooms ---------------------------
import type { CoreVec2 } from "../../core/shared.js";
import { PI, TAU, col, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, lathe, sph } from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import { CTX, SPARKLES, gy, light } from "../../props/context.js";

const COBWEB_COLOR = 0xd8d8d0;
const COBWEB_SPOKES = 6;
const COBWEB_RINGS = 3;
const COBWEB_RING_SEGMENTS = 5;
const COBWEB_QUARTER_TURN = PI / 2;
const CAVE_RUBBLE_COLOR = 0x6e6860;
const BOULDER_COLOR = 0x77706a;
const STALAGMITE_COLOR = 0x8a8278;
const STALAGMITE_BIG_HEIGHT = 1.2;
const STALAGMITE_SOLID_HEIGHT = 0.5;
const CRYSTAL_SHARDS = 6;
const CRYSTAL_BASE_COLOR = 0x5a5560;
const MUSHROOM_STEM_COLOR = 0xd8d0c0;
const MUSHROOM_GLOW_COLOR = 0x5af0d0;

// A web strung across a corner: spokes fanning over a quarter turn, joined by rings of thread.
export function cobweb(x: number, y: number, z: number, ry: number, s = 0.8) {
  const thread = (cx: number, cy: number, length: number, angle: number) =>
    box(cx, cy, 0, length, 0.008, 0.008, COBWEB_COLOR, 0, {
      rz: angle,
      occ: 0,
    });
  const spokeAngle = (i: number, count: number) =>
    -PI / 2 + (i / count) * COBWEB_QUARTER_TURN;
  B.push(x, y, z, ry);
  for (let i = 0; i < COBWEB_SPOKES; i++) {
    const angle = spokeAngle(i, COBWEB_SPOKES - 1);
    thread((Math.cos(angle) * s) / 2, (Math.sin(angle) * s) / 2, s, angle);
  }
  for (let ring = 1; ring <= COBWEB_RINGS; ring++) {
    const radius = (ring / COBWEB_RINGS) * s;
    for (let i = 0; i < COBWEB_RING_SEGMENTS; i++) {
      const a0 = spokeAngle(i, COBWEB_RING_SEGMENTS);
      const a1 = spokeAngle(i + 1, COBWEB_RING_SEGMENTS);
      const x0 = Math.cos(a0) * radius;
      const y0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius;
      const y1 = Math.sin(a1) * radius;
      thread(
        (x0 + x1) / 2,
        (y0 + y1) / 2 - 0.004,
        Math.hypot(x1 - x0, y1 - y0),
        Math.atan2(y1 - y0, x1 - x0),
      );
    }
  }
  B.pop();
}

export function rubble(
  x: number,
  z: number,
  n = 8,
  s = 1,
  c = CAVE_RUBBLE_COLOR,
) {
  for (let i = 0; i < n; i++) {
    const r = rnd(0.1, 0.32) * s;
    const stoneX = x + rnd(-0.8, 0.8) * s;
    const stoneZ = z + rnd(-0.8, 0.8) * s;
    sph(stoneX, gy(x, z) + r * 0.3, stoneZ, r, vary(c, 0.12), PAT.STONE, {
      det: 0,
      jit: 0.3,
      sy: 0.7,
      ry: rnd(0, 3),
      occ: 0,
    });
  }
}

interface RegionBoulderOpts {
  y?: number;
  sy?: number;
  sx?: number;
  occ?: number;
  col?: boolean;
}

// A boulder sunk a fifth of its radius into the floor; solid unless `col` is false.
export function boulder(
  x: number,
  z: number,
  s: number,
  c = BOULDER_COLOR,
  o: RegionBoulderOpts = {},
) {
  const y = (o.y ?? gy(x, z)) - s * 0.2;
  sph(x, y, z, s, vary(c, 0.1), PAT.ROCK, {
    det: 1,
    jit: 0.3,
    sy: o.sy ?? 0.75,
    sx: o.sx ?? rnd(0.9, 1.3),
    ry: rnd(0, TAU),
    occ: o.occ ?? 1,
  });
  if (o.col !== false) colCirc(x, z, s * 0.85, y - 0.5, y + s * 1.4);
}

// A tapering spike of rock; only a tall one blocks light, and only a tall-enough one blocks walking.
export function stalagmite(
  x: number,
  z: number,
  h: number,
  c = STALAGMITE_COLOR,
) {
  const y = gy(x, z);
  const r = h * rnd(0.18, 0.26);
  const profile: CoreVec2[] = [
    [0.001, 0],
    [r, 0],
    [r * 0.8, h * 0.25],
    [r * 0.5, h * 0.6],
    [r * 0.18, h * 0.9],
    [0.001, h],
  ];
  lathe(x, y - 0.05, z, profile, 7, vary(c, 0.1), PAT.ROCK, {
    ry: rnd(0, TAU),
    occ: h > STALAGMITE_BIG_HEIGHT ? 1 : 0,
  });
  if (h > STALAGMITE_SOLID_HEIGHT) colCirc(x, z, r * 0.9, y - 0.3, y + h);
}

interface RegionCrystalClusterOpts {
  y?: number;
  light?: boolean;
  int?: number;
  range?: number;
}

// A glowing cluster of tilted shards on a stone base, with a light and drifting sparkles.
export function crystalCluster(
  x: number,
  z: number,
  s: number,
  c: number,
  o: RegionCrystalClusterOpts = {},
) {
  const y = o.y ?? gy(x, z);
  B.push(x, y, z, rnd(0, TAU));
  for (let i = 0; i < CRYSTAL_SHARDS; i++) {
    cyl(
      rnd(-0.25, 0.25) * s,
      -0.05,
      rnd(-0.2, 0.2) * s,
      0,
      rnd(0.06, 0.12) * s,
      rnd(0.4, 1.0) * s,
      5,
      c,
      0,
      {
        em: 1.7,
        rx: rnd(-0.45, 0.45),
        rz: rnd(-0.45, 0.45),
        occ: 0,
      },
    );
  }
  sph(0, -0.05, 0, 0.3 * s, CRYSTAL_BASE_COLOR, PAT.STONE, {
    det: 0,
    sy: 0.4,
    occ: 0,
  });
  B.pop();
  if (o.light !== false) {
    light(x, y + 0.6 * s, z, {
      color: c,
      int: o.int ?? 3,
      range: o.range ?? 6,
      flick: 0.04,
      glow: 0.7 * s,
      prio: 1,
    });
  }
  SPARKLES.push({
    p: B.wp(x, y + 0.4 * s, z),
    r: 0.5 * s,
    c: col(c).clone().lerp(col(0xffffff), 0.4),
    rate: 1.6,
    ug: CTX.ug,
  });
  colCirc(x, z, 0.35 * s, y - 0.3, y + s);
}

interface RegionMushroomOpts {
  light?: boolean;
  int?: number;
  range?: number;
}

// Glowing toadstools scattered around a point, with one soft light over the patch.
export function mushrooms(
  x: number,
  z: number,
  n: number,
  c = MUSHROOM_GLOW_COLOR,
  o: RegionMushroomOpts = {},
) {
  const groundY = gy(x, z);
  for (let i = 0; i < n; i++) {
    const px = x + rnd(-0.7, 0.7);
    const pz = z + rnd(-0.7, 0.7);
    const height = rnd(0.12, 0.45);
    const capRadius = height * rnd(0.45, 0.7);
    cyl(
      px,
      groundY - 0.02,
      pz,
      capRadius * 0.22,
      capRadius * 0.3,
      height,
      6,
      MUSHROOM_STEM_COLOR,
      0,
      { occ: 0 },
    );
    const capProfile: CoreVec2[] = [
      [0.001, 0],
      [capRadius, 0.02],
      [capRadius * 0.85, capRadius * 0.45],
      [capRadius * 0.4, capRadius * 0.75],
      [0.001, capRadius * 0.8],
    ];
    lathe(px, groundY + height - 0.02, pz, capProfile, 9, c, 0, {
      em: 1.2,
      occ: 0,
    });
  }
  if (o.light !== false) {
    light(x, groundY + 0.5, z, {
      color: c,
      int: o.int ?? 2.2,
      range: o.range ?? 5,
      flick: 0.03,
      glow: 0.45,
      prio: 0,
    });
  }
}
