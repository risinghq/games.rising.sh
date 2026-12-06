// NEW: long snout, tall ears, bushy black-tipped tail (Howlin' Hal, Howie, Big Tom)
import { PI, part, ICO0, ICO1, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const coyote = {
  fur: 0xb39a78,
  belly: 0xebe0cb,
  headC: 0xb8a07e,
  limb: 0x8c7559,
  foot: 0x5d4b3b,
  skull: [0.32, 0.3, 0.31],
  eyeY: 0.07,
  face(h, c) {
    const tan = c(0xb39a78);
    part(CONE, tan, [0, -0.05, 0.38], [0.14, 0.34, 0.12], [PI / 2, 0, 0], h);
    part(
      CONE,
      c(0xeee4d0),
      [0, -0.1, 0.36],
      [0.1, 0.28, 0.07],
      [PI / 2, 0, 0],
      h,
    );
    part(
      ICO0,
      c(0x2b2522),
      [0, -0.035, 0.55],
      [0.045, 0.04, 0.04],
      [0, 0, 0],
      h,
    );
    for (const sx of [-1, 1]) {
      part(
        CONE,
        tan,
        [sx * 0.17, 0.33, -0.04],
        [0.09, 0.24, 0.05],
        [0, 0, sx * -0.25],
        h,
      );
      part(
        CONE,
        c(0x7a6450),
        [sx * 0.165, 0.31, -0.005],
        [0.05, 0.16, 0.02],
        [0, 0, sx * -0.25],
        h,
      );
    }
  },
  tail(t, c) {
    t.rotation.x = 0.5;
    part(
      ICO1,
      c(0xb39a78),
      [0, -0.12, -0.16],
      [0.11, 0.12, 0.2],
      [0.6, 0, 0],
      t,
    );
    part(
      ICO1,
      c(0xa58b6a),
      [0, -0.27, -0.3],
      [0.1, 0.11, 0.17],
      [0.9, 0, 0],
      t,
    );
    part(
      ICO1,
      c(0x3a302a),
      [0, -0.38, -0.38],
      [0.07, 0.08, 0.1],
      [1.1, 0, 0],
      t,
    );
  },
} satisfies Species;
