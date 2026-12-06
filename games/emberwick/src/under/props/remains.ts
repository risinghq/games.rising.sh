// ---- underground props: bones and treasure ----------------------------------------------
import type { CoreVec2 } from "../../core/shared.js";
import { PI, R, TAU, col, pick, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { ball, box, cyl, lathe, sph } from "../../core/geometry/primitives.js";
import { CTX, MET, SPARKLES, gy } from "../../props/context.js";

const BONE_COLOR = 0xe0d8c0;
const SKULL_COLOR = 0xe8e0c8;
const SKULL_SOCKET_COLOR = 0x1a1410;
const BONES_SKULL_CHANCE = 0.7;
const GOLD_COIN_COUNT = 40;
const GOLD_COIN_SPREAD = 1.5;
const GEM_COLORS = [0xd8203a, 0x2a8ad8, 0x3ad86a, 0xb04ad8];
const GEM_COUNT = 5;
const GEM_SPREAD = 0.6;
const GOLD_GLINT_COLOR = 0xffe08a;

export function skull(
  x: number,
  y: number,
  z: number,
  ry = 0,
  s = 1,
  c = SKULL_COLOR,
) {
  B.push(x, y, z, ry);
  ball(0, 0.11 * s, 0, 0.1 * s, c, 0, { sy: 0.9, ws: 8, hs: 6 });
  box(0, 0.0, 0.04 * s, 0.11 * s, 0.05 * s, 0.09 * s, c, 0);
  for (const side of [-1, 1]) {
    ball(
      side * 0.035 * s,
      0.11 * s,
      0.085 * s,
      0.025 * s,
      SKULL_SOCKET_COLOR,
      0,
      { ws: 5, hs: 4 },
    );
  }
  B.pop();
}

// Long bones strewn about a point, and usually a skull among them.
export function bones(x: number, z: number, n = 6, s = 1) {
  const y = gy(x, z);
  for (let i = 0; i < n; i++) {
    const px = x + rnd(-0.7, 0.7) * s;
    const pz = z + rnd(-0.7, 0.7) * s;
    const length = rnd(0.25, 0.6) * s;
    const angle = rnd(0, TAU);
    B.push(px, y + 0.04, pz, angle);
    cyl(-length / 2, 0, 0, 0.025, 0.025, length, 5, BONE_COLOR, 0, {
      rz: -PI / 2,
      occ: 0,
    });
    for (const end of [-1, 1]) {
      ball((end * length) / 2, 0.01, 0, 0.045, SKULL_COLOR, 0, {
        ws: 5,
        hs: 4,
        occ: 0,
      });
    }
    B.pop();
  }
  if (R() < BONES_SKULL_CHANCE) {
    skull(
      x + rnd(-0.4, 0.4),
      y,
      z + rnd(-0.4, 0.4),
      rnd(-1, 1),
      s * rnd(0.9, 1.6),
    );
  }
}

function coinMound(x: number, y: number, z: number, r: number) {
  const profile: CoreVec2[] = [
    [0.001, 0],
    [r, 0],
    [r * 0.75, r * 0.22],
    [r * 0.35, r * 0.4],
    [0.001, r * 0.45],
  ];
  lathe(x, y - 0.02, z, profile, 14, MET.gold, PAT.METAL, {
    smooth: true,
    em: 0.25,
    occ: 0,
  });
}

// Loose coins heaped toward the middle: the closer to the centre, the higher they sit.
function scatterCoins(x: number, y: number, z: number, r: number) {
  for (let i = 0; i < GOLD_COIN_COUNT; i++) {
    const angle = rnd(0, TAU);
    const distance = rnd(0, r * GOLD_COIN_SPREAD);
    const coinY = y + Math.max(0, (r - distance) * 0.4) + 0.005;
    cyl(
      x + Math.cos(angle) * distance,
      coinY,
      z + Math.sin(angle) * distance,
      0.04,
      0.04,
      0.012,
      7,
      MET.gold,
      PAT.METAL,
      {
        rx: rnd(-0.3, 0.3),
        rz: rnd(-0.3, 0.3),
        occ: 0,
      },
    );
  }
}

function scatterGems(x: number, y: number, z: number, r: number) {
  for (let i = 0; i < GEM_COUNT; i++) {
    const angle = rnd(0, TAU);
    const distance = rnd(0, r * GEM_SPREAD);
    sph(
      x + Math.cos(angle) * distance,
      y + r * 0.3,
      z + Math.sin(angle) * distance,
      0.05,
      pick(GEM_COLORS),
      0,
      {
        det: 0,
        em: 1.4,
        occ: 0,
      },
    );
  }
}

function goblet(x: number, y: number, z: number) {
  const profile: CoreVec2[] = [
    [0.001, 0],
    [0.07, 0],
    [0.02, 0.03],
    [0.015, 0.12],
    [0.06, 0.16],
    [0.07, 0.26],
    [0.001, 0.22],
  ];
  B.push(x, y, z, 0.4, 0.25);
  lathe(0, 0, 0, profile, 9, MET.gold, PAT.METAL, { occ: 0 });
  B.pop();
}

// A dented crown: an open band with six points.
function crown(x: number, y: number, z: number) {
  const CROWN_POINTS = 6;
  const CROWN_RADIUS = 0.13;
  B.push(x, y, z, 0.3, 0.3);
  cyl(0, 0, 0, CROWN_RADIUS, CROWN_RADIUS, 0.08, 10, MET.gold, PAT.METAL, {
    open: true,
    occ: 0,
  });
  for (let i = 0; i < CROWN_POINTS; i++) {
    const angle = (i / CROWN_POINTS) * TAU;
    cyl(
      Math.cos(angle) * CROWN_RADIUS,
      0.08,
      Math.sin(angle) * CROWN_RADIUS,
      0,
      0.03,
      0.08,
      4,
      MET.gold,
      PAT.METAL,
      {
        occ: 0,
      },
    );
  }
  B.pop();
}

// A hoard: a mound of gold with coins, gems, a goblet and a crown, glinting.
export function coinPile(x: number, z: number, r: number) {
  const y = gy(x, z);
  coinMound(x, y, z, r);
  scatterCoins(x, y, z, r);
  scatterGems(x, y, z, r);
  goblet(x + r * 0.5, y + r * 0.15, z - r * 0.3);
  crown(x - r * 0.3, y + r * 0.38, z + r * 0.1);
  SPARKLES.push({
    p: B.wp(x, y + r * 0.4, z),
    r: r * 0.9,
    c: col(GOLD_GLINT_COLOR),
    rate: 2.5,
    ug: CTX.ug,
  });
}
