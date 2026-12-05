import { pick, rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, lathe, sph } from "../core/geometry/primitives.js";
import { colBox } from "../core/physics.js";
import type { GeomColor } from "../props/context.js";
import { MET, WOOD, candle, fire } from "../props/context.js";
import { bottle, jar } from "../props/tableware.js";

export function shelfUnit(
  x: number,
  z: number,
  ry: number,
  w = 1.6,
  h = 2.0,
  items = "mixed",
) {
  const _occ = B.occ;
  B.occ = 1;
  B.push(x, 0, z, ry);
  box(0, 0, -0.16, w, h, 0.04, shade(WOOD.mid, 0.7), PAT.PLANK);
  for (const s of [-1, 1])
    box(s * (w / 2 - 0.03), 0, 0, 0.06, h, 0.36, WOOD.mid, PAT.PLANK);
  box(0, h - 0.04, 0, w, 0.05, 0.36, WOOD.mid, PAT.PLANK);
  for (let i = 0; i < 4; i++) {
    const y = 0.05 + (i * (h - 0.1)) / 3.6;
    box(0, y, 0, w - 0.1, 0.04, 0.34, WOOD.mid, PAT.PLANK);
    let px = -w / 2 + 0.16;
    while (px < w / 2 - 0.14) {
      const k =
        items === "bread"
          ? "bread"
          : pick(["jar", "bottle", "pot", "box", "jar", "cloth"]);
      if (k === "jar")
        jar(px, y + 0.04, 0, pick([0xc9b48a, 0x9e6a3c, 0x7d8a5a, 0xb05a3a]));
      else if (k === "bottle")
        bottle(px, y + 0.04, 0, pick([0x2f6a3a, 0x6a2424, 0x2a3f7a, 0x8a6a2a]));
      else if (k === "pot")
        lathe(
          px,
          y + 0.04,
          0,
          [
            [0.001, 0],
            [0.08, 0],
            [0.1, 0.1],
            [0.06, 0.18],
            [0.07, 0.2],
            [0.001, 0.2],
          ],
          8,
          pick([0xa2563a, 0x8a7a5a, 0x5a6a7a]),
          PAT.NOISE,
        );
      else if (k === "box")
        box(
          px,
          y + 0.04,
          0,
          0.16,
          rnd(0.1, 0.22),
          0.22,
          pick([0x8a5a3a, 0xa88a5a, 0x5a4a3a]),
          PAT.PLANK,
        );
      else if (k === "cloth")
        box(
          px,
          y + 0.04,
          0,
          0.18,
          0.12,
          0.26,
          pick([0x7a3a6a, 0x3a5a8a, 0xc8a03a, 0x4a7a4a]),
          PAT.NOISE,
        );
      else
        ball(
          px,
          y + 0.1,
          0.02,
          0.07,
          pick([0xb87a3a, 0xc68a44, 0x9a5a2a]),
          PAT.NOISE,
          { sx: 1.6, sy: 0.75 },
        );
      px += k === "bread" ? 0.24 : rnd(0.15, 0.26);
    }
  }
  colBox(0, 0, w, 0.42, 0, h);
  B.pop();
  B.occ = _occ;
}
interface RegionFireplaceOpts {
  w?: number;
  d?: number;
  ch?: number;
  c?: GeomColor;
  fs?: number;
  int?: number;
  pot?: boolean;
  kf?: string;
  lit?: boolean;
  label?: string;
  memory?: string;
}
export function fireplace(
  x: number,
  z: number,
  ry: number,
  o: RegionFireplaceOpts = {},
) {
  const _occ = B.occ;
  B.occ = 1;
  const w = o.w ?? 2.2,
    d = o.d ?? 0.9,
    ch = o.ch ?? 3.0,
    c = o.c ?? 0x8e877c;
  B.push(x, 0, z, ry);
  box(0, 0, 0.25, w + 0.5, 0.1, d + 0.5, shade(c, 0.85), PAT.STONE);
  for (const s of [-1, 1])
    box(s * (w / 2 - 0.25), 0.1, 0, 0.5, 1.15, d, c, PAT.STONE);
  box(0, 1.25, 0, w, 0.55, d, c, PAT.STONE);
  box(0, 1.8, 0.1, w + 0.24, 0.1, d + 0.2, WOOD.dark, PAT.PLANK);
  box(0, 1.9, -0.12, w - 0.3, ch - 1.9, d - 0.24, c, PAT.STONE);
  box(0, 0.1, -d / 2 + 0.06, w - 0.95, 1.15, 0.08, 0x1d1915, PAT.NOISE);
  const kf = fire(0, 0.1, 0.02, o.fs ?? 1.0, {
    int: o.int ?? 9,
    kf: o.kf,
    lit: o.lit,
    label: o.label,
    memory: o.memory,
  });
  candle(-w / 2 + 0.3, 1.9, 0.18);
  candle(w / 2 - 0.3, 1.9, 0.18);
  if (o.pot) {
    box(0, 1.15, 0.05, 0.03, 0.12, 0.03, MET.iron);
    lathe(
      0,
      0.55,
      0.05,
      [
        [0.001, 0],
        [0.18, 0.02],
        [0.24, 0.16],
        [0.22, 0.3],
        [0.2, 0.32],
      ],
      10,
      MET.iron,
      PAT.METAL,
    );
  }
  colBox(0, 0.05, w + 0.5, d + 0.4, 0, 2);
  B.pop();
  B.occ = _occ;
  return kf;
}
export function hangingHerbs(x: number, y: number, z: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const px = x + (i - n / 2) * 0.22;
    box(px, y - 0.3, z, 0.015, 0.3, 0.015, 0x6a5a3a);
    sph(
      px,
      y - 0.42,
      z,
      0.08,
      pick([0x6a8a3a, 0x8a7a3a, 0x7a5a6a, 0x5a7a4a]),
      PAT.LEAF,
      { det: 0, sy: 1.8, occ: 0 },
    );
  }
}
export function loaf(x: number, y: number, z: number, s = 1) {
  ball(
    x,
    y + 0.05 * s,
    z,
    0.1 * s,
    pick([0xb87a3a, 0xc68a44, 0xa8642e]),
    PAT.NOISE,
    { sx: 1.7, sy: 0.75 },
  );
}
