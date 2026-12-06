import { PI, part, taperTube, ICO0, ICO1, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const possum = {
  fur: 0xa9a8ad,
  belly: 0xe9e5dc,
  headC: 0xf1ede4,
  limb: 0x4b4a4f,
  foot: 0xe9a3a7,
  face(h, c) {
    part(
      CONE,
      c(0xf1ede4),
      [0, -0.06, 0.36],
      [0.14, 0.28, 0.14],
      [PI / 2, 0, 0],
      h,
    );
    part(
      ICO0,
      c(0xe9a3a7),
      [0, -0.06, 0.51],
      [0.055, 0.05, 0.05],
      [0, 0, 0],
      h,
    );
    for (const sx of [-1, 1])
      part(
        ICO1,
        c(0x2d2c30),
        [sx * 0.23, 0.24, -0.02],
        [0.11, 0.12, 0.045],
        [0, sx * 0.3, sx * -0.35],
        h,
      );
  },
  tail(t, c) {
    taperTube(
      [
        [0, 0, 0],
        [0, -0.14, -0.22],
        [0.06, -0.3, -0.45],
        [0.2, -0.36, -0.62],
        [0.33, -0.27, -0.68],
        [0.35, -0.12, -0.6],
      ],
      0.06,
      0.018,
      c(0xe9a3a7),
      t,
    );
  },
} satisfies Species;
