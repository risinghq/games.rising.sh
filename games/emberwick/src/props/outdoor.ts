import { PI, lerp, pick, rnd, shade, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { emit } from "../core/geometry/emission.js";
import {
  ball,
  box,
  cyl,
  lathe,
  pumpkin,
  pumpkinSrc,
  torus,
  tris,
} from "../core/geometry/primitives.js";
import { colBox, colCirc } from "../core/physics.js";
import { terrainH } from "../core/terrain/height_cache.js";
import {
  GeomColor,
  GeomPropOptions,
  GeomVec2,
  MET,
  WOOD,
  gy,
  light,
} from "./context.js";
import { crate } from "./interior_fixtures.js";
import { hayBale } from "./specialty_fixtures.js";

export function fence(points: GeomVec2[], o: GeomPropOptions = {}) {
  // polyline of [x,z] in frame coords; picket fence that follows the ground
  const c = o.c ?? 0x8a6a48,
    h: number = o.h ?? 0.9;
  const follow = o.ground || (B.ground >= 0 && B.st.length === B.ground);
  const gh = (x: number, z: number) => {
    if (!follow) return 0;
    const p = B.wp(x, 0, z);
    return terrainH(p.x, p.z) - p.y;
  };
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i],
      [x1, z1] = points[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0),
      a: number = Math.atan2(-(z1 - z0), x1 - x0);
    const ns = follow ? Math.max(1, Math.ceil(L / 2.2)) : 1,
      l: number = L / ns;
    for (let k = 0; k < ns; k++) {
      const xa = lerp(x0, x1, k / ns),
        za: number = lerp(z0, z1, k / ns),
        xb: number = lerp(x0, x1, (k + 1) / ns),
        zb: number = lerp(z0, z1, (k + 1) / ns);
      const ya = gh(xa, za),
        yb: number = gh(xb, zb),
        ym: number = (ya + yb) / 2,
        tilt: number = Math.atan2(yb - ya, l);
      B.push((xa + xb) / 2, ym, (za + zb) / 2, a);
      for (const yy of [0.3, h - 0.18])
        box(
          0,
          yy - 0.035,
          0,
          l / Math.cos(tilt) + 0.03,
          0.07,
          0.05,
          shade(c, 0.85),
          PAT.PLANK,
          { rz: tilt },
        );
      const n = Math.max(1, Math.round(l / 0.22));
      for (let q = 0; q <= n; q++) {
        if (q === 0 && k > 0) continue;
        const px: number = -l / 2 + (q * l) / n,
          py: number = lerp(ya, yb, q / n) - ym;
        const post =
          (q === 0 && k === 0) ||
          (q === n && k === ns - 1) ||
          q === 0 ||
          q === n;
        box(
          px,
          py - 0.08,
          0.04,
          post ? 0.1 : 0.07,
          (post ? h + 0.1 : h - 0.05 + (q % 2) * 0.05) + 0.03,
          post ? 0.1 : 0.03,
          post ? shade(c, 0.7) : vary(c, 0.06),
          PAT.PLANK,
          { occ: 0 },
        );
      }
      colBox(
        0,
        0,
        l,
        0.16,
        Math.min(ya, yb) - ym - 0.3,
        Math.max(ya, yb) - ym + h,
      );
      B.pop();
    }
  }
}
export function marketStall(
  x: number,
  z: number,
  ry: number,
  o: GeomPropOptions = {},
) {
  const w = o.w ?? 2.8,
    d: number = o.d ?? 1.6,
    cloth: GeomColor = o.cloth ?? 0xb83a30;
  B.push(x, gy(x, z), z, ry);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(
        sx * (w / 2 - 0.08),
        0,
        sz * (d / 2 - 0.08),
        0.1,
        sz < 0 ? 2.5 : 2.2,
        0.1,
        WOOD.mid,
        PAT.PLANK,
      );
  box(0, 0.85, d / 2 - 0.35, w - 0.1, 0.08, 0.7, WOOD.light, PAT.PLANK);
  box(0, 0, d / 2 - 0.35, w - 0.2, 0.85, 0.06, WOOD.mid, PAT.PLANK, {
    ao: 0.3,
  });
  B.push(0, 2.35, 0, 0, -0.18);
  box(0, 0, 0, w + 0.3, 0.05, d + 0.5, cloth, PAT.STRIPE, { uv: 0 });
  B.pop();
  for (let i = 0; i < 9; i++)
    tris(
      [
        -w / 2 - 0.15 + (i * (w + 0.3)) / 9,
        2.2,
        d / 2 + 0.28,
        -w / 2 - 0.15 + ((i + 1) * (w + 0.3)) / 9,
        2.2,
        d / 2 + 0.28,
        -w / 2 - 0.15 + ((i + 0.5) * (w + 0.3)) / 9,
        2.0,
        d / 2 + 0.3,
      ],
      i % 2 ? cloth : 0xeee4cc,
      0,
    );
  const goods = o.goods || "produce";
  for (let i = 0; i < 6; i++) {
    const px: number = -w / 2 + 0.35 + i * ((w - 0.7) / 5);
    if (goods === "produce") {
      if (i % 2) pumpkin(px, 0.93, d / 2 - 0.35, 0.13);
      else
        crate(px, d / 2 - 0.35, 0.1, 0.3, {
          y: 0.93,
          fill: i % 4 ? "apples" : "cabbage",
          nocol: true,
        });
    } else if (goods === "cloth")
      box(
        px,
        0.93,
        d / 2 - 0.35,
        0.34,
        0.08 + (i % 3) * 0.05,
        0.4,
        pick([0x7a3a6a, 0x3a5a8a, 0xc8a03a, 0x4a7a4a, 0xa83a2a]),
        PAT.NOISE,
      );
    else if (goods === "pots")
      lathe(
        px,
        0.93,
        d / 2 - 0.35,
        [
          [0.001, 0],
          [0.1, 0],
          [0.15, 0.12],
          [0.09, 0.26],
          [0.11, 0.3],
          [0.001, 0.3],
        ],
        9,
        pick([0xa2563a, 0x8a6a4a, 0x6a7a8a]),
        PAT.NOISE,
      );
  }
  colBox(0, 0, w, d, 0, 2.3);
  B.pop();
}
export function well(x: number, z: number) {
  B.push(x, gy(x, z), z, 0);
  cyl(0, 0, 0, 1.0, 1.05, 0.85, 10, 0x8f877a, PAT.STONE);
  cyl(0, 0.84, 0, 0.82, 0.82, 0.02, 10, 0x1d3a44, 0, { occ: 0 });
  for (const s of [-1, 1])
    box(s * 0.85, 0.8, 0, 0.12, 1.5, 0.12, WOOD.dark, PAT.PLANK);
  box(0, 2.2, 0, 2.0, 0.08, 0.12, WOOD.dark);
  cyl(0.75, 1.75, 0, 0.12, 0.12, 1.5, 8, WOOD.mid, PAT.PLANK, { rz: PI / 2 });
  B.push(0, 2.25, 0, 0);
  box(-0.6, 0, -0.75, 1.5, 0.06, 1.6, 0x6b4a33, PAT.SLATE, {
    rz: -0.55,
    uv: 3,
  });
  box(0.6, 0, -0.75, 1.5, 0.06, 1.6, 0x6b4a33, PAT.SLATE, {
    rz: 0.55,
    uv: 3,
    ry: 0,
  });
  B.pop();
  cyl(0.2, 1.1, 0, 0.13, 0.11, 0.25, 8, WOOD.mid, PAT.PLANK);
  colCirc(0, 0, 1.1, 0, 2.5);
  B.pop();
}
export function noticeBoard(x: number, z: number, ry: number) {
  B.push(x, gy(x, z), z, ry);
  for (const s of [-1, 1])
    box(s * 0.75, 0, 0, 0.12, 2.1, 0.12, WOOD.dark, PAT.BARK);
  box(0, 0.9, 0.02, 1.5, 1.0, 0.06, WOOD.mid, PAT.PLANK);
  box(0, 2.0, 0.02, 1.8, 0.06, 0.4, WOOD.dark, PAT.PLANK, { rx: -0.2 });
  for (let i = 0; i < 5; i++)
    box(
      rnd(-0.55, 0.55),
      rnd(1.0, 1.65),
      0.06,
      rnd(0.22, 0.34),
      rnd(0.25, 0.3),
      0.01,
      pick([0xefe4c8, 0xe8d8b0, 0xf4ecd8]),
      0,
      { rz: rnd(-0.15, 0.15) },
    );
  colBox(0, 0, 1.7, 0.3, 0, 2);
  B.pop();
}
export function signpost(x: number, z: number, ry: number, labels: number[]) {
  B.push(x, gy(x, z), z, ry);
  cyl(0, 0, 0, 0.07, 0.08, 2.4, 6, WOOD.dark, PAT.BARK);
  labels.forEach((a: number, i: number) => {
    B.push(0, 1.9 - i * 0.32, 0, a);
    box(0.45, 0, 0.06, 0.9, 0.22, 0.05, WOOD.light, PAT.PLANK);
    tris([0.9, 0, 0.06, 1.05, 0.11, 0.06, 0.9, 0.22, 0.06], WOOD.light, 0);
    B.pop();
  });
  colCirc(0, 0, 0.12, 0, 2.4);
  B.pop();
}
export function scarecrow(x: number, z: number, ry: number) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.08, 1.9, 0.08, WOOD.dark, PAT.BARK);
  box(0, 1.35, 0, 1.4, 0.07, 0.07, WOOD.dark, PAT.BARK);
  box(0, 0.9, 0, 0.5, 0.65, 0.28, 0x8a5a3a, PAT.NOISE);
  for (const s of [-1, 1])
    box(s * 0.45, 1.25, 0, 0.5, 0.18, 0.2, 0x8a5a3a, PAT.NOISE);
  ball(0, 1.75, 0, 0.18, 0xd8b65a, PAT.STRAW);
  cyl(0, 1.85, 0, 0.36, 0.36, 0.03, 12, 0xc89a4a, PAT.STRAW);
  cyl(0, 1.87, 0, 0.14, 0.18, 0.2, 10, 0xc89a4a, PAT.STRAW);
  colCirc(0, 0, 0.3, 0, 2);
  B.pop();
}
export function gravestone(x: number, z: number, ry: number, k = 0) {
  B.push(
    x,
    gy(x, z),
    z,
    ry + rnd(-0.12, 0.12),
    rnd(-0.08, 0.08),
    rnd(-0.06, 0.06),
  );
  const c = vary(0x8c8a84, 0.12);
  if (k % 3 === 0) {
    box(0, 0, 0, 0.55, 0.7, 0.14, c, PAT.STONE);
    cyl(0, 0.7, -0.07, 0.275, 0.275, 0.14, 10, c, PAT.STONE, { rx: PI / 2 });
  } else if (k % 3 === 1) {
    box(0, 0, 0, 0.12, 1.0, 0.12, c, PAT.STONE);
    box(0, 0.62, 0, 0.5, 0.12, 0.12, c, PAT.STONE);
  } else box(0, 0, 0, 0.6, 0.55, 0.16, c, PAT.STONE);
  box(0, 0, 0.55, 0.7, 0.06, 0.9, 0x5a6a3a, PAT.LEAF, { occ: 0 });
  colBox(0, 0, 0.6, 0.2, 0, 1);
  B.pop();
}
export function woodpile(x: number, z: number, ry: number) {
  B.push(x, gy(x, z), z, ry);
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 6 - r; i++)
      cyl(
        -0.75 + i * 0.3 + r * 0.15,
        0.13 + r * 0.25,
        -0.5,
        0.13,
        0.13,
        1.0,
        7,
        vary(0x7a5634, 0.1),
        PAT.BARK,
        { rx: PI / 2 },
      );
  box(0, 0, 0, 2.0, 0.08, 1.1, WOOD.dark);
  colBox(0, 0, 1.9, 1.1, 0, 1.1);
  B.pop();
}
export function cart(x: number, z: number, ry: number) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0.62, 0, 1.4, 0.08, 2.1, WOOD.mid, PAT.PLANK);
  for (const s of [-1, 1])
    box(s * 0.68, 0.7, 0, 0.06, 0.4, 2.1, WOOD.mid, PAT.PLANK);
  box(0, 0.7, -1.02, 1.4, 0.4, 0.06, WOOD.mid, PAT.PLANK);
  for (const s of [-1, 1]) {
    cyl(s * 0.8, 0.45, 0.3, 0.45, 0.45, 0.08, 12, WOOD.dark, PAT.PLANK, {
      rz: PI / 2,
    });
    torus(s * 0.84, 0.45, 0.3, 0.43, 0.035, 4, 16, MET.iron, PAT.METAL, {
      ry: PI / 2,
    });
  }
  for (const s of [-1, 1])
    box(s * 0.35, 0.4, 1.6, 0.07, 0.07, 1.4, WOOD.dark, 0, { rx: 0.25 });
  hayBale(0, 0.15, 0.2, 0.7);
  pumpkin(-0.35, 0.7, -0.6, 0.18);
  pumpkin(0.3, 0.7, -0.7, 0.15, 0xe07a24);
  colBox(0, 0.1, 1.7, 2.3, 0, 1.4);
  B.pop();
}
export function jackOLantern(
  x: number,
  z: number,
  s: number = 0.24,
  ry: number = 0,
  y: number = 0,
) {
  B.push(x, y + gy(x, z), z, ry);
  emit(pumpkinSrc(s), null, 0xd8661c, PAT.NOISE, {});
  cyl(0, s * 1.4, 0, s * 0.07, s * 0.1, s * 0.3, 5, 0x5a4a1e, 0);
  // carved face: glowing triangles hugging the pumpkin's front surface
  const em = { em: -3.5, occ: 0 };
  const fy = s * 0.72;
  const sz = (px: number, py: number) =>
    s *
      1.09 *
      Math.sqrt(
        Math.max(0, 1 - (px / (s * 1.09)) ** 2 - ((py - fy) / (s * 0.72)) ** 2),
      ) +
    0.012;
  const T = (pts: GeomVec2[]) =>
    tris(
      pts.flatMap(([px, py]) => [px, py, sz(px, py)]),
      0xffc04a,
      0,
      em,
    );
  T([
    [-s * 0.44, fy + s * 0.1],
    [-s * 0.16, fy + s * 0.1],
    [-s * 0.3, fy + s * 0.34],
  ]);
  T([
    [s * 0.16, fy + s * 0.1],
    [s * 0.44, fy + s * 0.1],
    [s * 0.3, fy + s * 0.34],
  ]);
  T([
    [-s * 0.46, fy - s * 0.14],
    [s * 0.46, fy - s * 0.14],
    [0, fy - s * 0.42],
  ]);
  const e = light(0, s * 0.8, 0, {
    color: 0xff9a3a,
    int: 1.6,
    range: 3.5,
    night: 1,
    glow: 0.55,
    flick: 0.3,
  });
  B.pop();
  return e;
}
