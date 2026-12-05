import { R, pick, rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, lathe } from "../core/geometry/primitives.js";
import { GeomColor, WOOD, gy } from "./context.js";

export function wallShelf(
  x: number,
  y: number,
  z: number,
  ry: number = 0,
  w: number = 1.2,
  items: "jars" | "bottles" | "mugs" | "mixed" = "jars",
) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0, 0, w, 0.04, 0.26, WOOD.mid, PAT.PLANK);
  for (const s of [-1, 1])
    box(s * (w / 2 - 0.1), -0.16, -0.08, 0.04, 0.16, 0.1, WOOD.dark);
  let px: number = -w / 2 + 0.1;
  while (px < w / 2 - 0.1) {
    const kind =
      items === "mixed"
        ? pick(["jar", "bottle", "mug", "pot"])
        : items === "bottles"
          ? R() < 0.8
            ? "bottle"
            : "jar"
          : items === "mugs"
            ? "mug"
            : pick(["jar", "jar", "pot", "bottle"]);
    if (kind === "jar")
      jar(px, 0.04, 0, pick([0xc9b48a, 0x9e6a3c, 0x7d8a5a, 0xb05a3a]));
    else if (kind === "bottle")
      bottle(
        px,
        0.04,
        0,
        pick([0x2f6a3a, 0x6a2424, 0x2a3f7a, 0x8a6a2a, 0x4a2a6a]),
      );
    else if (kind === "mug") mug(px, 0.04, 0);
    else
      lathe(
        px,
        0.04,
        0,
        [
          [0.001, 0],
          [0.07, 0.01],
          [0.09, 0.08],
          [0.06, 0.16],
          [0.07, 0.18],
          [0.001, 0.18],
        ],
        8,
        pick([0xa2563a, 0x8a7a5a, 0x5a6a7a]),
        PAT.NOISE,
      );
    px += rnd(0.14, 0.24);
  }
  B.pop();
}
export function jar(x: number, y: number, z: number, c: GeomColor) {
  lathe(
    x,
    y,
    z,
    [
      [0.001, 0],
      [0.06, 0],
      [0.07, 0.08],
      [0.05, 0.14],
      [0.045, 0.16],
      [0.001, 0.16],
    ],
    8,
    c,
    PAT.NOISE,
  );
  box(x, y + 0.155, z, 0.08, 0.02, 0.08, 0xd8c8a0, 0);
}
export function bottle(
  x: number,
  y: number,
  z: number,
  c: GeomColor,
  s: number = 1,
) {
  lathe(
    x,
    y,
    z,
    [
      [0.001, 0],
      [0.045 * s, 0],
      [0.05 * s, 0.13 * s],
      [0.02 * s, 0.19 * s],
      [0.016 * s, 0.26 * s],
      [0.001, 0.26 * s],
    ],
    8,
    c,
    PAT.METAL,
  );
  cyl(x, y + 0.255 * s, z, 0.018 * s, 0.018 * s, 0.03 * s, 5, 0x8a6a3a);
}
export function potion(x: number, y: number, z: number, c: GeomColor) {
  lathe(
    x,
    y,
    z,
    [
      [0.001, 0],
      [0.06, 0.02],
      [0.07, 0.07],
      [0.04, 0.12],
      [0.018, 0.14],
      [0.018, 0.19],
      [0.001, 0.19],
    ],
    9,
    c,
    PAT.METAL,
    { em: 0.6, occ: 0 },
  );
  cyl(x, y + 0.185, z, 0.02, 0.02, 0.03, 5, 0x8a6a3a);
}
export function mug(
  x: number,
  y: number,
  z: number,
  c: GeomColor = WOOD.light,
) {
  cyl(x, y, z, 0.05, 0.045, 0.11, 8, c, PAT.PLANK);
  box(x + 0.06, y + 0.03, z, 0.02, 0.06, 0.02, shade(c, 0.8));
  cyl(x, y + 0.1, z, 0.042, 0.042, 0.012, 8, 0xe8d8a8);
}
export function plate(
  x: number,
  y: number,
  z: number,
  food?: "bread" | "pie" | "apple",
) {
  cyl(x, y, z, 0.13, 0.1, 0.02, 10, 0xe2dccb, 0);
  if (food === "bread")
    ball(x, y + 0.04, z, 0.07, 0xb87a3a, PAT.NOISE, { sx: 1.4, sy: 0.6 });
  else if (food === "apple") {
    ball(x - 0.04, y + 0.05, z, 0.04, 0xb8302a, 0);
    ball(x + 0.04, y + 0.05, z + 0.02, 0.04, 0x9cbf3a, 0);
  } else if (food === "pie") {
    cyl(x, y + 0.02, z, 0.1, 0.09, 0.04, 12, 0xd98a2a, PAT.NOISE);
  }
}
