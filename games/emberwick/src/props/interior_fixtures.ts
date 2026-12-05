import { PI, pick, rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import {
  ball,
  box,
  cyl,
  lathe,
  sph,
  tris,
} from "../core/geometry/primitives.js";
import { colBox, colCirc } from "../core/physics.js";
import { GeomColor, GeomPropOptions, MET, WOOD, gy } from "./context.js";

export function chest(
  x: number,
  z: number,
  ry: number = 0,
  c: GeomColor = WOOD.red,
) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.9, 0.42, 0.52, c, PAT.PLANK, { ao: 0.3 });
  cyl(0.45, 0.42, 0, 0.26, 0.26, 0.9, 8, shade(c, 1.1), PAT.PLANK, {
    rz: PI / 2,
  });
  for (const s of [-0.3, 0.3])
    box(s, 0, 0, 0.06, 0.62, 0.55, MET.iron, PAT.METAL);
  box(0, 0.3, 0.27, 0.1, 0.12, 0.03, MET.brass, PAT.METAL);
  colBox(0, 0, 0.9, 0.52, 0, 0.6);
  B.pop();
}
export function barrel(x: number, z: number, o: GeomPropOptions = {}) {
  const h = o.h ?? 0.9,
    r: number = o.r ?? 0.32,
    c: GeomColor = o.c ?? WOOD.mid,
    y: number = o.y ?? 0;
  B.push(x, y + gy(x, z), z, o.ry || 0, o.lying ? PI / 2 : 0);
  if (o.lying) B.push(0, -h / 2, -r * 1.02, 0);
  lathe(
    0,
    0,
    0,
    [
      [0.001, 0],
      [r * 0.83, 0],
      [r * 0.97, h * 0.25],
      [r * 1.02, h * 0.5],
      [r * 0.97, h * 0.75],
      [r * 0.83, h],
      [0.001, h],
    ],
    12,
    c,
    PAT.BARK,
    { uvs: 0.5 },
  );
  for (const t of [0.14, 0.86])
    cyl(0, h * t - 0.025, 0, r * 0.93, r * 0.93, 0.05, 12, MET.iron, PAT.METAL);
  if (o.top === "apples")
    for (let i = 0; i < 7; i++)
      ball(
        rnd(-0.6, 0.6) * r,
        h + 0.02,
        rnd(-0.6, 0.6) * r,
        0.055,
        pick([0xb8302a, 0xc8452a, 0x9cbf3a]),
        0,
      );
  if (o.lying) B.pop();
  if (!o.lying && !o.nocol) colCirc(0, 0, r, 0, h);
  B.pop();
}
export function crate(
  x: number,
  z: number,
  ry: number = 0,
  s: number = 0.6,
  o: GeomPropOptions = {},
) {
  const y = o.y ?? 0,
    c: GeomColor = o.c ?? WOOD.light;
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0, 0, s, s, s, c, PAT.PLANK);
  for (const e of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    box(
      e[0] * (s / 2 - 0.02),
      0,
      e[1] * (s / 2 - 0.02),
      0.06,
      s,
      0.06,
      shade(c, 0.7),
    );
  box(0, s - 0.03, 0, s + 0.02, 0.05, s + 0.02, shade(c, 0.78));
  if (o.fill === "apples")
    for (let i = 0; i < 9; i++)
      ball(
        rnd(-0.35, 0.35) * s,
        s - 0.02,
        rnd(-0.35, 0.35) * s,
        0.05,
        pick([0xb8302a, 0xd0542e, 0x9cbf3a]),
        0,
      );
  if (o.fill === "cabbage")
    for (let i = 0; i < 4; i++)
      sph(
        rnd(-0.25, 0.25) * s,
        s,
        rnd(-0.25, 0.25) * s,
        0.11,
        0x7aa84a,
        PAT.LEAF,
        { det: 1, jit: 0.15 },
      );
  if (!o.nocol) colBox(0, 0, s, s, 0, s + y);
  B.pop();
}
export function sack(
  x: number,
  z: number,
  ry: number = 0,
  c: GeomColor = 0xc8b48a,
) {
  B.push(x, gy(x, z), z, ry);
  lathe(
    0,
    0,
    0,
    [
      [0.001, 0],
      [0.22, 0.02],
      [0.26, 0.2],
      [0.22, 0.42],
      [0.12, 0.52],
      [0.06, 0.56],
      [0.001, 0.58],
    ],
    9,
    c,
    PAT.NOISE,
  );
  cyl(0, 0.5, 0, 0.07, 0.07, 0.04, 6, 0x8a6a3a);
  colCirc(0, 0, 0.24, 0, 0.55);
  B.pop();
}
export function rug(
  x: number,
  z: number,
  ry: number,
  w: number,
  d: number,
  c: GeomColor,
) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0.004, 0, w, 0.014, d, c, PAT.RUG, { uv: 2, occ: 0 });
  B.pop();
}
export function painting(
  x: number,
  y: number,
  z: number,
  ry: number,
  w: number,
  h: number,
  scene: number = 0,
) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0, 0, w + 0.12, h + 0.12, 0.05, MET.gold, PAT.METAL);
  const sky = [0x7aa6c8, 0xe9a46a, 0x3b4a7a][scene % 3],
    land: number = [0x5a7a3a, 0x7a5a3a, 0x2a4a3a][scene % 3];
  box(0, 0.06 + h * 0.45, 0.026, w, h * 0.55, 0.01, sky, PAT.NOISE);
  box(0, 0.06, 0.026, w, h * 0.45, 0.01, land, PAT.NOISE);
  sph(w * 0.22, 0.06 + h * 0.78, 0.035, Math.min(w, h) * 0.08, 0xf4e6b0, 0, {
    det: 0,
    sz: 0.2,
  });
  B.pop();
}
export function banner(
  x: number,
  y: number,
  z: number,
  ry: number,
  w: number,
  h: number,
  c: GeomColor,
  emblem: GeomColor = MET.gold,
) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, h, 0.02, w + 0.2, 0.04, 0.04, WOOD.dark);
  box(0, 0.25, 0.03, w, h - 0.25, 0.015, c, PAT.NOISE);
  tris([-w / 2, 0.25, 0.03, 0, 0, 0.03, w / 2, 0.25, 0.03], c, PAT.NOISE);
  sph(0, h * 0.55, 0.045, w * 0.22, emblem, PAT.METAL, { det: 0, sz: 0.15 });
  B.pop();
}
export function counter(
  x: number,
  z: number,
  ry: number,
  len: number,
  o: GeomPropOptions = {},
) {
  const h = 1.05,
    d: number = 0.66,
    c: GeomColor = o.c ?? WOOD.red;
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, len, h - 0.06, d - 0.12, c, PAT.PLANK, { ao: 0.3 });
  box(0, h - 0.07, 0, len + 0.1, 0.07, d + 0.04, shade(c, 1.25), PAT.PLANK);
  box(0, 0, d / 2 - 0.05, len, 0.1, 0.05, shade(c, 0.6));
  const n = Math.max(2, Math.floor(len / 0.8));
  for (let i = 0; i <= n; i++)
    box(
      -len / 2 + 0.05 + (i * (len - 0.1)) / n,
      0.1,
      d / 2 - 0.05,
      0.07,
      h - 0.22,
      0.04,
      shade(c, 0.72),
    );
  if (!o.nocol) colBox(0, 0, len + 0.1, d + 0.04, 0, h);
  B.pop();
}
export function kegRack(x: number, z: number, ry: number, n: number = 3) {
  const _occ = B.occ;
  B.occ = 1;
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, n * 0.62 + 0.1, 0.35, 0.5, WOOD.dark, PAT.PLANK);
  for (let i = 0; i < n; i++) {
    const px: number = -((n - 1) * 0.62) / 2 + i * 0.62;
    B.push(px, 0.35 + 0.3, 0.25, 0, -PI / 2);
    lathe(
      0,
      0,
      0,
      [
        [0.001, 0],
        [0.24, 0],
        [0.29, 0.25],
        [0.24, 0.5],
        [0.001, 0.5],
      ],
      12,
      WOOD.mid,
      PAT.BARK,
      { uvs: 0.5 },
    );
    for (const t of [0.08, 0.42])
      cyl(0, t, 0, 0.27, 0.27, 0.04, 12, MET.iron, PAT.METAL);
    B.pop();
    box(px, 0.62, 0.27, 0.04, 0.08, 0.06, MET.brass, PAT.METAL);
  }
  colBox(0, 0, n * 0.62 + 0.1, 0.6, 0, 1);
  B.pop();
  B.occ = _occ;
}
