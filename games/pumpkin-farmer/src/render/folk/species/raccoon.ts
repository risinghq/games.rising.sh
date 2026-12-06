import { part, ICO0, ICO1, CYL, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const raccoon = {
  fur: 0x8f8b86,
  belly: 0xc9c4bb,
  limb: 0x3c3836,
  eyeZ: 0.345,
  face(h, c) {
    const dark = c(0x2f2b29),
      light = c(0xe8e3da);
    part(ICO1, dark, [0, 0.04, 0.22], [0.31, 0.085, 0.13], [0, 0, 0], h);
    part(ICO1, light, [0, -0.09, 0.28], [0.14, 0.09, 0.13], [0, 0, 0], h);
    part(ICO0, dark, [0, -0.06, 0.41], [0.05, 0.04, 0.04], [0, 0, 0], h);
    for (const sx of [-1, 1]) {
      part(
        ICO1,
        light,
        [sx * 0.11, 0.14, 0.26],
        [0.07, 0.03, 0.03],
        [0, 0, 0],
        h,
      );
      part(
        CONE,
        c(0x8f8b86),
        [sx * 0.2, 0.3, -0.02],
        [0.08, 0.15, 0.05],
        [0, 0, sx * -0.35],
        h,
      );
      part(
        ICO0,
        light,
        [sx * 0.24, 0.37, -0.02],
        [0.03, 0.03, 0.02],
        [0, 0, 0],
        h,
      );
    }
  },
  tail(t, c) {
    t.rotation.x = -0.9; // a ringed stack raked up and back
    for (let i = 0; i < 6; i++)
      part(
        CYL,
        c(i % 2 ? 0x2f2b29 : 0xa29d96),
        [0, 0.06 + i * 0.12, 0],
        [0.12 - i * 0.012, 0.12, 0.12 - i * 0.012],
        [0, 0, 0],
        t,
      );
  },
} satisfies Species;
