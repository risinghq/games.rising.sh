import { PI, TAU, pick, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, lathe, sph, torus } from "../core/geometry/primitives.js";
import { colCirc } from "../core/physics.js";
import type { GeomPropOptions } from "./context.js";
import { MET, WOOD, candle, gy, light } from "./context.js";

export function chandelier(
  x: number,
  y: number,
  z: number,
  r = 0.6,
  n = 6,
  o: GeomPropOptions = {},
) {
  B.push(x, y + gy(x, z), z, 0);
  box(0, 0.05, 0, 0.03, o.chain ?? 0.7, 0.03, MET.iron);
  torus(0, 0, 0, r, 0.028, 4, 18, MET.iron, PAT.METAL, { rx: PI / 2 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    box(
      (Math.cos(a) * r) / 2,
      0,
      (Math.sin(a) * r) / 2,
      r,
      0.025,
      0.025,
      MET.iron,
      0,
      { ry: -a },
    );
    candle(Math.cos(a) * r, 0.01, Math.sin(a) * r, { h: 0.12 });
  }
  B.pop();
  light(x, y + 0.2, z, {
    color: 0xffb55e,
    int: o.int ?? 6,
    range: o.range ?? 9,
    glow: 0.7,
    flick: 0.12,
    prio: 1,
  });
}
export function lanternHang(
  x: number,
  y: number,
  z: number,
  o: GeomPropOptions = {},
) {
  B.push(x, y + gy(x, z), z, 0);
  box(0, 0, 0, 0.2, 0.26, 0.2, MET.iron, PAT.METAL);
  box(0, 0.03, 0, 0.16, 0.2, 0.16, 0xffc66a, 0, { em: -2.6, occ: 0 });
  cyl(0, 0.26, 0, 0, 0.16, 0.12, 4, MET.iron, PAT.METAL, { r0: PI / 4 });
  box(0, 0.38, 0, 0.03, o.chain ?? 0.08, 0.03, MET.iron);
  B.pop();
  return light(x, y + 0.13, z, {
    color: 0xffae55,
    int: o.int ?? 5,
    range: o.range ?? 8,
    night: o.night ?? 1,
    glow: o.glow ?? 0.9,
    flick: 0.1,
    prio: o.prio || 0,
  });
}
export function wallLantern(
  x: number,
  y: number,
  z: number,
  ry: number,
  o: GeomPropOptions = {},
) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0.3, 0.14, 0.04, 0.04, 0.3, MET.iron);
  const e = lanternHang(0, -0.05, 0.3, { ...o, chain: 0.04 });
  B.pop();
  return e;
}
export function plantPot(x: number, z: number, o: GeomPropOptions = {}) {
  const y = o.y ?? 0;
  B.push(x, y + gy(x, z), z, 0);
  lathe(
    0,
    0,
    0,
    [
      [0.001, 0],
      [0.13, 0],
      [0.18, 0.28],
      [0.2, 0.3],
      [0.001, 0.3],
    ],
    9,
    0xa7553a,
    PAT.NOISE,
  );
  for (let i = 0; i < 4; i++)
    sph(
      rnd(-0.08, 0.08),
      0.36 + rnd(0, 0.12),
      rnd(-0.08, 0.08),
      rnd(0.1, 0.15),
      pick([0x4a7a3a, 0x5a8a3a, 0x3e6a32]),
      PAT.LEAF,
      { det: 0, jit: 0.2 },
    );
  if (!o.nocol) colCirc(0, 0, 0.2, 0, 0.6);
  B.pop();
}
export function flowerBox(
  x: number,
  y: number,
  z: number,
  ry: number,
  w: number,
) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0, 0, w, 0.2, 0.22, WOOD.mid, PAT.PLANK);
  box(0, 0.18, 0, w - 0.04, 0.03, 0.18, 0x4a3426, PAT.NOISE);
  for (let i = 0; i < Math.floor(w / 0.12); i++) {
    const px: number = -w / 2 + 0.08 + i * 0.12;
    sph(
      px,
      0.24,
      rnd(-0.04, 0.04),
      0.07,
      pick([0x4f7d36, 0x5f8f3a]),
      PAT.LEAF,
      { det: 0, occ: 0 },
    );
    sph(
      px + rnd(-0.03, 0.03),
      0.3,
      rnd(-0.04, 0.04),
      0.04,
      pick([0xd8433a, 0xf2c94a, 0xe86fa0, 0xf4f0e8, 0x9b5ad8]),
      0,
      { det: 0, occ: 0 },
    );
  }
  B.pop();
}
