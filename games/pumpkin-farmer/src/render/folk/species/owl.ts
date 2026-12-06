// NEW: facial disc, big amber eyes, ear tufts, wings (Edna Hootley, Prof. Hoot)
import { PI, part, ICO1, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const owl = {
  fur: 0x8a7558,
  belly: 0xdacdb3,
  headC: 0x8f7a5c,
  limb: 0xc9a24a,
  foot: 0xc9a24a,
  wing: 0x76624a,
  skull: [0.36, 0.32, 0.33],
  eyeZ: 0.32,
  eyeY: 0.06,
  eyeX: 0.125,
  eyeS: 1.15,
  iris: 0xf2b84b,
  waddle: 0.09,
  face(h, c) {
    part(ICO1, c(0xe4d7bd), [0, 0.03, 0.18], [0.31, 0.25, 0.17], [0, 0, 0], h);
    part(ICO1, c(0x6e5a42), [0, 0.13, 0.31], [0.05, 0.06, 0.03], [0, 0, 0], h);
    part(
      CONE,
      c(0x5a4a3a),
      [0, -0.05, 0.35],
      [0.05, 0.13, 0.05],
      [PI * 0.62, 0, 0],
      h,
    );
    for (const sx of [-1, 1]) {
      part(
        CONE,
        c(0x6e5a42),
        [sx * 0.2, 0.33, -0.01],
        [0.075, 0.2, 0.05],
        [0, 0, sx * -0.4],
        h,
      );
      part(
        ICO1,
        c(0x8f7a5c),
        [sx * 0.16, 0.12, 0.27],
        [0.1, 0.035, 0.04],
        [0, 0, sx * -0.35],
        h,
      );
    }
  },
  tail(t, c) {
    part(
      ICO1,
      c(0x6e5a42),
      [0, -0.12, -0.08],
      [0.15, 0.05, 0.17],
      [-0.7, 0, 0],
      t,
    );
  },
  back(b, c) {
    for (let i = 0; i < 3; i++)
      part(
        ICO1,
        c(0xc8b897),
        [(i - 1) * 0.07, 0.5 - (i % 2) * 0.06, 0.27],
        [0.025, 0.02, 0.01],
        [0, 0, 0],
        b,
      );
  },
} satisfies Species;
