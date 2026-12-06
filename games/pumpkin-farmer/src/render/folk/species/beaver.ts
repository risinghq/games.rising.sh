// flat paddle tail, buck teeth, little round ears (Augustus Vance, Bea)
import { part, ICO0, ICO1, BOX } from "../../kit.js";
import type { Species } from "./types.js";

export const beaver = {
  fur: 0x8a6446,
  belly: 0xc6a27c,
  limb: 0x5b4130,
  foot: 0x3f3128,
  webbed: true,
  skull: [0.35, 0.3, 0.32],
  face(h, c) {
    part(ICO1, c(0xc9a77f), [0, -0.08, 0.25], [0.17, 0.13, 0.14], [0, 0, 0], h);
    part(
      ICO0,
      c(0x2e2420),
      [0, -0.01, 0.38],
      [0.065, 0.045, 0.04],
      [0, 0, 0],
      h,
    );
    for (const sx of [-1, 1]) {
      part(
        BOX,
        c(0xf4ead2),
        [sx * 0.026, -0.2, 0.33],
        [0.046, 0.085, 0.025],
        [0.15, 0, 0],
        h,
      );
      part(
        ICO1,
        c(0x6e4e36),
        [sx * 0.24, 0.2, -0.04],
        [0.075, 0.075, 0.04],
        [0, sx * 0.3, 0],
        h,
      );
    }
  },
  tail(t, c) {
    part(
      ICO1,
      c(0x4e3d33),
      [0, -0.3, -0.3],
      [0.19, 0.045, 0.34],
      [-0.5, 0, 0],
      t,
    );
  },
} satisfies Species;
