import { R, TAU, pick, rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl } from "../core/geometry/primitives.js";
import { colBox, colCirc } from "../core/physics.js";
import {
  GeomColor,
  GeomPropOptions,
  MET,
  WOOD,
  candle,
  gy,
} from "./context.js";
import { bottle } from "./tableware.js";

export function table(
  x: number,
  z: number,
  ry: number = 0,
  w: number = 1.6,
  d: number = 0.9,
  o: GeomPropOptions = {},
) {
  const h = o.h ?? 0.78,
    c: GeomColor = o.c ?? WOOD.mid,
    t: number = 0.06;
  B.push(x, gy(x, z), z, ry);
  box(0, h - t, 0, w, t, d, c, PAT.PLANK);
  const lx: number = w / 2 - 0.09,
    lz: number = d / 2 - 0.09;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(sx * lx, 0, sz * lz, 0.08, h - t, 0.08, shade(c, 0.78), PAT.PLANK);
  box(0, h - t - 0.09, lz, w - 0.22, 0.09, 0.04, shade(c, 0.8), PAT.PLANK);
  box(0, h - t - 0.09, -lz, w - 0.22, 0.09, 0.04, shade(c, 0.8), PAT.PLANK);
  if (o.cloth) box(0, h, 0, w * 0.5, 0.012, d + 0.03, o.cloth, PAT.NOISE);
  if (!o.nocol) colBox(0, 0, w, d, 0, h);
  B.pop();
}
export function roundTable(
  x: number,
  z: number,
  r: number = 0.6,
  o: GeomPropOptions = {},
) {
  const h = o.h ?? 0.76,
    c: GeomColor = o.c ?? WOOD.mid;
  B.push(x, gy(x, z), z, 0);
  cyl(0, h - 0.06, 0, r, r, 0.06, 14, c, PAT.PLANK);
  cyl(0, 0.05, 0, 0.07, 0.09, h - 0.1, 8, shade(c, 0.8), PAT.PLANK);
  cyl(0, 0, 0, r * 0.45, r * 0.5, 0.06, 10, shade(c, 0.7), PAT.PLANK);
  colCirc(0, 0, r, 0, h);
  B.pop();
}
export function chair(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  const c = o.c ?? WOOD.mid;
  B.push(x, gy(x, z), z, ry);
  box(0, 0.42, 0, 0.44, 0.05, 0.44, c, PAT.PLANK);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(sx * 0.18, 0, sz * 0.18, 0.05, 0.42, 0.05, shade(c, 0.8));
  box(0, 0.47, -0.2, 0.44, 0.52, 0.05, c, PAT.PLANK);
  box(0, 0.92, -0.2, 0.5, 0.06, 0.07, shade(c, 0.85), PAT.PLANK);
  if (o.cushion) box(0, 0.47, 0.02, 0.38, 0.045, 0.36, o.cushion, PAT.NOISE);
  colCirc(0, 0, 0.22, 0, 0.9);
  B.pop();
}
export function armchair(
  x: number,
  z: number,
  ry: number = 0,
  c: GeomColor = 0x7a2f2a,
) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.86, 0.42, 0.8, shade(c, 0.85), PAT.NOISE, { ao: 0.3 });
  box(0, 0.42, 0.04, 0.62, 0.1, 0.68, c, PAT.NOISE);
  box(0, 0.42, -0.34, 0.86, 0.62, 0.16, c, PAT.NOISE);
  for (const s of [-1, 1])
    box(s * 0.36, 0.42, 0.02, 0.14, 0.26, 0.76, shade(c, 0.92), PAT.NOISE);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(sx * 0.36, -0.02, sz * 0.32, 0.07, 0.06, 0.07, WOOD.dark);
  colBox(0, 0, 0.86, 0.8, 0, 1);
  B.pop();
}
export function stool(x: number, z: number, c: GeomColor = WOOD.light) {
  B.push(x, gy(x, z), z, rnd(0, 3));
  cyl(0, 0.45, 0, 0.18, 0.18, 0.05, 9, c, PAT.PLANK);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    box(
      Math.cos(a) * 0.11,
      0,
      Math.sin(a) * 0.11,
      0.04,
      0.45,
      0.04,
      shade(c, 0.75),
      0,
      { rz: Math.cos(a) * 0.1, rx: -Math.sin(a) * 0.1 },
    );
  }
  colCirc(0, 0, 0.17, 0, 0.5);
  B.pop();
}
export function bench(
  x: number,
  z: number,
  ry: number = 0,
  len: number = 1.6,
  o: GeomPropOptions = {},
) {
  const c = o.c ?? WOOD.mid;
  B.push(x, gy(x, z), z, ry);
  box(0, 0.42, 0, len, 0.06, 0.36, c, PAT.PLANK);
  for (const s of [-1, 1])
    box(s * (len / 2 - 0.12), 0, 0, 0.07, 0.42, 0.32, shade(c, 0.8), PAT.PLANK);
  if (o.back) {
    box(0, 0.48, -0.16, len, 0.45, 0.05, c, PAT.PLANK);
  }
  if (!o.nocol) colBox(0, 0, len, 0.4, 0, 0.5);
  B.pop();
}
export function bed(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  const w = o.w ?? 1.15,
    L: number = o.len ?? 2.0,
    c: GeomColor = o.c ?? WOOD.mid,
    bl: GeomColor = o.blanket ?? 0x8c2f2f;
  B.push(x, gy(x, z), z, ry);
  box(0, 0.16, 0, w, 0.22, L, c, PAT.PLANK);
  for (const sx of [-1, 1]) {
    box(
      sx * (w / 2 - 0.04),
      0,
      -L / 2 + 0.04,
      0.08,
      1.05,
      0.08,
      shade(c, 0.85),
    );
    box(sx * (w / 2 - 0.04), 0, L / 2 - 0.04, 0.08, 0.62, 0.08, shade(c, 0.85));
  }
  box(0, 0.38, -L / 2 + 0.04, w - 0.08, 0.55, 0.05, c, PAT.PLANK);
  box(0, 0.38, L / 2 - 0.04, w - 0.08, 0.16, 0.05, c, PAT.PLANK);
  box(0, 0.38, 0.03, w - 0.1, 0.16, L - 0.18, 0xe9e1cd, PAT.NOISE);
  box(0, 0.54, -L / 2 + 0.3, w - 0.32, 0.11, 0.36, 0xf6f1e6, PAT.NOISE);
  box(0, 0.54, 0.24, w - 0.04, 0.07, L - 0.72, bl, PAT.RUG, { uv: 2 });
  box(0, 0.42, 0.24, w + 0.02, 0.16, L - 0.72, shade(bl, 0.8), PAT.NOISE);
  colBox(0, 0, w, L, 0, 0.75);
  B.pop();
}
export function wardrobe(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  const _occ = B.occ;
  B.occ = 1;
  const w = o.w ?? 1.2,
    h: number = o.h ?? 2.0,
    d: number = 0.56,
    c: GeomColor = o.c ?? WOOD.red;
  B.push(x, gy(x, z), z, ry);
  box(0, 0.05, 0, w, h - 0.05, d, c, PAT.PLANK, { ao: 0.25 });
  box(0, h, 0, w + 0.1, 0.09, d + 0.07, shade(c, 0.8), PAT.PLANK);
  box(0, 0, 0, w + 0.04, 0.08, d + 0.02, shade(c, 0.7));
  for (const s of [-1, 1]) {
    box(
      (s * w) / 4,
      0.16,
      d / 2,
      w / 2 - 0.08,
      h - 0.3,
      0.025,
      shade(c, 1.12),
      PAT.PLANK,
    );
    box(s * 0.05, h / 2, d / 2 + 0.03, 0.03, 0.12, 0.025, MET.brass, PAT.METAL);
  }
  colBox(0, 0, w, d, 0, h);
  B.pop();
  B.occ = _occ;
}
export function dresser(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  const w = o.w ?? 1.1,
    h: number = 0.85,
    d: number = 0.5,
    c: GeomColor = o.c ?? WOOD.mid;
  B.push(x, gy(x, z), z, ry);
  box(0, 0.06, 0, w, h - 0.06, d, c, PAT.PLANK, { ao: 0.25 });
  box(0, h, 0, w + 0.06, 0.04, d + 0.04, shade(c, 1.15), PAT.PLANK);
  for (let i = 0; i < 3; i++) {
    box(
      0,
      0.12 + i * 0.24,
      d / 2,
      w - 0.1,
      0.2,
      0.02,
      shade(c, 1.1),
      PAT.PLANK,
    );
    box(
      0,
      0.2 + i * 0.24,
      d / 2 + 0.02,
      0.12,
      0.03,
      0.02,
      MET.brass,
      PAT.METAL,
    );
  }
  colBox(0, 0, w, d, 0, h);
  B.pop();
}
export function nightstand(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.45, 0.55, 0.4, WOOD.mid, PAT.PLANK, { ao: 0.3 });
  box(0, 0.55, 0, 0.5, 0.04, 0.44, WOOD.light, PAT.PLANK);
  if (o.candle !== false) candle(0.06, 0.59, 0.02, { light: !!o.light });
  colBox(0, 0, 0.45, 0.4, 0, 0.6);
  B.pop();
}
export function bookshelf(
  x: number,
  z: number,
  ry: number = 0,
  o: GeomPropOptions = {},
) {
  const _occ = B.occ;
  B.occ = 1;
  const w = o.w ?? 1.2,
    h: number = o.h ?? 2.1,
    d: number = 0.36,
    c: GeomColor = o.c ?? WOOD.dark,
    n: number = o.n ?? 5;
  B.push(x, gy(x, z), z, ry);
  box(0, 0, -d / 2 + 0.02, w, h, 0.04, shade(c, 0.7), PAT.PLANK);
  box(-w / 2 + 0.03, 0, 0, 0.06, h, d, c, PAT.PLANK);
  box(w / 2 - 0.03, 0, 0, 0.06, h, d, c, PAT.PLANK);
  box(0, h - 0.05, 0, w, 0.06, d, c, PAT.PLANK);
  const sh = (h - 0.15) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.06 + i * sh;
    box(0, y, 0, w - 0.1, 0.04, d - 0.02, c, PAT.PLANK);
    const gap = R() < 0.35 ? rnd(0.12, 0.4) : 0;
    const bw = w - 0.16 - gap,
      side: number = R() < 0.5 ? 1 : -1;
    box(
      (side * gap) / 2,
      y + 0.04,
      0.01,
      bw,
      Math.min(0.31, sh - 0.07),
      d - 0.1,
      0xffffff,
      PAT.BOOKS,
      { uv: 1, uo: rnd(0, 40) },
    );
    if (gap > 0.2 && R() < 0.7)
      bottle(
        -side * ((w - 0.16) / 2 - gap / 2),
        y + 0.04,
        0,
        pick([0x3c7a4a, 0x7a2a2a, 0x3a4a8a]),
      );
  }
  colBox(0, 0, w, d, 0, h);
  B.pop();
  B.occ = _occ;
}
