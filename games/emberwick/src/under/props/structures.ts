// ---- underground props: shoring, cage, magic circle and rune stone ----------------------
import { PI, TAU, lerp, shade } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B, UD0 } from "../../core/geometry/builder.js";
import { box, cyl, torus } from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import { MET, WOOD, candle, gy } from "../../props/context.js";
import { RegionPoint } from "../../reg_a/vegetation-types.js";

const CAGE_BAR_COUNT = 14;
const MAGIC_RING_SEGMENTS = 48;
const MAGIC_PENTAGRAM_POINTS = 5;
const MAGIC_PENTAGRAM_SKIP = 2;
const MAGIC_RUNE_COUNT = 16;
const MAGIC_CANDLE_COUNT = 5;
const MAGIC_GLOW = 2.0;
const TIMBER_POST_SETBACK = 0.12;

// Shoring posts against a tunnel wall, one every `every` metres; they're cut away with the wall they lean on.
export function timberFrame(
  a: RegionPoint,
  b: RegionPoint,
  nix: number,
  niz: number,
  ya: number,
  yb: number,
  h: number,
  every = 3.0,
) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const postCount = Math.floor(length / every);
  if (postCount < 1) return;
  const facing = Math.atan2(nix, niz);
  for (let i = 1; i <= postCount; i++) {
    const t = (i - 0.5) / postCount;
    const x = lerp(a[0], b[0], t) + nix * TIMBER_POST_SETBACK;
    const z = lerp(a[1], b[1], t) + niz * TIMBER_POST_SETBACK;
    const y = lerp(ya, yb, t);
    B.ud = { fy: y, ax: 0, az: 0, nx: nix, nz: niz, k: 1 };
    box(x, y - 0.1, z, 0.22, h + 0.1, 0.22, WOOD.dark, PAT.BARK, {
      ry: facing,
      occ: 0,
    });
    box(
      x - nix * 0.05,
      y + h - 0.24,
      z - niz * 0.05,
      0.36,
      0.2,
      0.36,
      shade(WOOD.dark, 0.85),
      PAT.PLANK,
      {
        ry: facing,
        occ: 0,
      },
    );
    B.ud = UD0;
  }
}

// An iron cage: rim, floor, a cone roof with a ring on top, and evenly spaced bars.
export function cage(x: number, z: number, r = 0.75, h = 1.9) {
  const y = gy(x, z);
  B.push(x, y, z, 0);
  cyl(0, 0, 0, r + 0.08, r + 0.12, 0.12, 14, MET.iron, PAT.METAL, { occ: 0 });
  cyl(0, h, 0, r + 0.06, r + 0.06, 0.1, 14, MET.iron, PAT.METAL, { occ: 0 });
  cyl(0, h + 0.1, 0, 0.1, r * 0.7, 0.3, 10, MET.iron, PAT.METAL, { occ: 0 });
  box(0, h + 0.4, 0, 0.04, 0.6, 0.04, MET.iron, 0);
  for (let i = 0; i < CAGE_BAR_COUNT; i++) {
    const angle = (i / CAGE_BAR_COUNT) * TAU;
    cyl(
      Math.cos(angle) * r,
      0.1,
      Math.sin(angle) * r,
      0.022,
      0.022,
      h - 0.05,
      4,
      MET.iron,
      PAT.METAL,
      { occ: 0 },
    );
  }
  B.pop();
  colCirc(x, z, r + 0.1, y - 0.3, y + h);
}

// Glowing lines on the floor: two rings, a pentagram, runes between them and candles outside.
export function magicCircle(x: number, z: number, r: number, c = 0x9a7aff) {
  const glow = { em: MAGIC_GLOW, occ: 0 };
  const pentagramAngle = (point: number) =>
    (point / MAGIC_PENTAGRAM_POINTS) * TAU - PI / 2;
  B.push(x, gy(x, z) + 0.012, z, 0);
  for (const ringRadius of [r, r * 0.84]) {
    torus(0, 0, 0, ringRadius, 0.03, 4, MAGIC_RING_SEGMENTS, c, 0, {
      rx: PI / 2,
      em: 2.2,
      occ: 0,
    });
  }
  const starRadius = r * 0.82;
  for (let i = 0; i < MAGIC_PENTAGRAM_POINTS; i++) {
    const a0 = pentagramAngle(i);
    const a1 = pentagramAngle(i + MAGIC_PENTAGRAM_SKIP);
    const x0 = Math.cos(a0) * starRadius;
    const z0 = Math.sin(a0) * starRadius;
    const x1 = Math.cos(a1) * starRadius;
    const z1 = Math.sin(a1) * starRadius;
    box(
      (x0 + x1) / 2,
      -0.004,
      (z0 + z1) / 2,
      Math.hypot(x1 - x0, z1 - z0),
      0.012,
      0.045,
      c,
      0,
      {
        ry: -Math.atan2(z1 - z0, x1 - x0),
        ...glow,
      },
    );
  }
  for (let i = 0; i < MAGIC_RUNE_COUNT; i++) {
    const angle = (i / MAGIC_RUNE_COUNT) * TAU;
    box(
      Math.cos(angle) * r * 0.92,
      -0.004,
      Math.sin(angle) * r * 0.92,
      0.1,
      0.012,
      0.06 + (i % 3) * 0.03,
      c,
      0,
      {
        ry: -angle,
        ...glow,
      },
    );
  }
  for (let i = 0; i < MAGIC_CANDLE_COUNT; i++) {
    const angle = pentagramAngle(i);
    candle(Math.cos(angle) * r * 1.12, 0, Math.sin(angle) * r * 1.12, {
      h: 0.22,
    });
  }
  B.pop();
}

// A standing stone with one glowing rune panel.
function runeStone(x: number, z: number, ry: number, c = 0x8ab0ff) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.55, 1.3, 0.3, 0x5a5c68, PAT.STONE, { occ: 0 });
  box(0, 0.55, 0.155, 0.22, 0.42, 0.01, c, 0, { em: 1.8, occ: 0 });
  B.pop();
}
