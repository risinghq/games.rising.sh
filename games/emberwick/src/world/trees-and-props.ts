import { R, TAU, pick, rnd, shade, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, sph } from "../core/geometry/primitives.js";
import { WATER_Y, addCircW, colCirc } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import type { GeomColor } from "../props/context.js";
import type { GeomTreeOptions } from "./types.js";
import { CANOPIES, VEG } from "../registry/scene.js";
import { AUTUMN, GREENS, trackVeg } from "./vegetation-state.js";

export function tree(
  x: number,
  z: number,
  type = "oak",
  s = 1,
  o: GeomTreeOptions = {},
) {
  trackVeg(x, z, (type === "pine" ? 1.5 : 1.4) * s, () =>
    treeRaw(x, z, type, s, o),
  );
}
function treeRaw(
  x: number,
  z: number,
  type = "oak",
  s = 1,
  o: GeomTreeOptions = {},
) {
  const y = o.y ?? terrainH(x, z);
  B.reset();
  B.to(VEG);
  B.occ = 1;
  B.push(x, y - 0.05, z, rnd(0, TAU));
  const trunkC = type === "birch" ? 0xd9d4c6 : vary(0x5e4532, 0.1);
  if (type === "pine") {
    cyl(0, 0, 0, 0.14 * s, 0.24 * s, 2.2 * s, 6, trunkC, PAT.BARK);
    const gc = vary(pick([0x2f5a34, 0x355f37, 0x2a4f30]), 0.08);
    for (let i = 0; i < 4; i++) {
      const yy = (1.0 + i * 1.05) * s,
        r = (1.9 - i * 0.38) * s;
      cyl(0, yy, 0, 0, r, 1.9 * s, 7, shade(gc, 1 + i * 0.06), PAT.LEAF, {
        sway: 0.45 + i * 0.25,
        swayH: 1,
        r0: i * 0.4,
      });
    }
    CANOPIES.push({ x, y: y + 3 * s, z, c: 0x3a6a3a, r: 1.5 * s, pine: 1 });
    colCirc(0, 0, 0.3 * s, -1, 3);
    B.pop();
    return;
  }
  const h = (type === "birch" ? 3.0 : type === "apple" ? 1.6 : 2.3) * s;
  cyl(
    0,
    0,
    0,
    0.17 * s * (type === "birch" ? 0.7 : 1),
    0.3 * s * (type === "birch" ? 0.7 : 1),
    h,
    7,
    trunkC,
    PAT.BARK,
  );
  if (type === "birch")
    for (let i = 0; i < 4; i++)
      box(0, rnd(0.4, h - 0.3), 0, 0.26 * s, 0.05, 0.26 * s, 0x2a2a28, 0, {
        ry: rnd(0, 3),
      });
  for (let i = 0; i < 3; i++) {
    const a = rnd(0, TAU),
      tl = rnd(0.7, 1.1) * s;
    cyl(0, h * rnd(0.55, 0.8), 0, 0.05 * s, 0.1 * s, tl, 5, trunkC, PAT.BARK, {
      ry: a,
      rz: 0.9,
    });
  }
  let palette: [number, ...number[]];
  if (type === "maple") palette = [pick(AUTUMN)];
  else if (type === "birch") palette = [0xe0b23a, 0xd8a030, 0xc8b040];
  else if (type === "apple") palette = [0x5f8c38];
  else palette = R() < 0.35 ? [pick(GREENS), pick(AUTUMN)] : [pick(GREENS)];
  const n = type === "birch" ? 4 : 5;
  const cr = (type === "birch" ? 0.95 : type === "apple" ? 1.1 : 1.35) * s;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.4, 0.4),
      d = i === 0 ? 0 : cr * rnd(0.6, 0.85);
    const yy = h + cr * (i === 0 ? 0.55 : rnd(0.0, 0.45));
    const c = vary(pick(palette), 0.1);
    sph(
      Math.cos(a) * d,
      yy,
      Math.sin(a) * d,
      cr * (i === 0 ? 1.15 : rnd(0.8, 1.0)),
      c,
      PAT.LEAF,
      { det: 1, jit: 0.18, sway: 0.7, sy: type === "birch" ? 1.25 : 0.9 },
    );
    if (i === 0) CANOPIES.push({ x, y: y + yy, z, c: palette[0], r: cr * 1.2 });
  }
  if (type === "apple")
    for (let i = 0; i < 9; i++) {
      const a = rnd(0, TAU),
        el = rnd(-0.2, 0.9);
      ball(
        Math.cos(a) * cr * 1.05 * Math.cos(el),
        h + cr * 0.5 + Math.sin(el) * cr,
        Math.sin(a) * cr * 1.05 * Math.cos(el),
        0.08,
        0xc4302a,
        0,
        { sway: 0.7, ws: 6, hs: 4 },
      );
    }
  colCirc(0, 0, 0.32 * s, -1, 3);
  B.pop();
}
export function bush(x: number, z: number, s = 1, c?: GeomColor) {
  trackVeg(x, z, 0.8 * s, () => bushRaw(x, z, s, c));
}
function bushRaw(x: number, z: number, s = 1, c?: GeomColor) {
  const y = terrainH(x, z);
  B.reset();
  B.to(VEG);
  B.occ = 0;
  const cc = c ?? vary(pick([0x4a7a32, 0x5a8a36, 0x6a8a3a, 0x8a7a32]), 0.1);
  for (let i = 0; i < 3; i++)
    sph(
      x + rnd(-0.4, 0.4) * s,
      y + 0.35 * s,
      z + rnd(-0.4, 0.4) * s,
      rnd(0.45, 0.65) * s,
      vary(cc, 0.08),
      PAT.LEAF,
      { det: 1, jit: 0.2, sway: 0.25, sy: 0.75 },
    );
  if (R() < 0.3)
    for (let i = 0; i < 5; i++)
      ball(
        x + rnd(-0.5, 0.5) * s,
        y + rnd(0.4, 0.7) * s,
        z + rnd(-0.5, 0.5) * s,
        0.05,
        pick([0xc8302a, 0xe8e0f0, 0x9b5ad8]),
        0,
        { ws: 5, hs: 4 },
      );
  B.occ = 1;
}
export function rock(x: number, z: number, s = 1) {
  trackVeg(x, z, 0.7 * s, () => rockRaw(x, z, s));
}
function rockRaw(x: number, z: number, s = 1) {
  const y = terrainH(x, z);
  B.reset();
  B.to(VEG);
  sph(x, y + 0.1 * s, z, 0.6 * s, vary(0x8a8a84, 0.12), PAT.ROCK, {
    det: 0,
    jit: 0.3,
    sy: 0.6,
    ry: rnd(0, 3),
  });
  if (s > 0.8) addCircW(x, z, 0.5 * s, y - 1, y + 1);
}
export function reeds(x: number, z: number, n = 6) {
  const y = terrainH(x, z);
  B.reset();
  B.to(VEG);
  B.occ = 0;
  for (let i = 0; i < n; i++) {
    const px = x + rnd(-0.6, 0.6),
      pz = z + rnd(-0.6, 0.6),
      h = rnd(0.9, 1.6);
    cyl(px, Math.max(y, WATER_Y - 0.3), pz, 0.012, 0.02, h, 4, 0x6a7a3a, 0, {
      sway: 0.6,
      swayH: 1,
      rx: rnd(-0.1, 0.1),
      rz: rnd(-0.1, 0.1),
    });
    if (R() < 0.6)
      cyl(
        px,
        Math.max(y, WATER_Y - 0.3) + h * 0.75,
        pz,
        0.035,
        0.035,
        0.2,
        5,
        0x5a3a22,
        0,
        { sway: 0.6 },
      );
  }
  B.occ = 1;
}

// grass & flowers as instanced, wind-swayed clumps
