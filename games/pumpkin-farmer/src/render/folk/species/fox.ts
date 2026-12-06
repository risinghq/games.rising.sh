// NEW: white cheeks, black socks, big ears, huge white-tipped tail (Sasha, Sienna Vale, Ladybug Lady)
import { PI, part, ICO0, ICO1, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const fox = {
  fur: 0xd2733a,
  belly: 0xf4efe6,
  headC: 0xd77a3e,
  limb: 0x3a2c26,
  foot: 0x2a211d,
  skull: [0.33, 0.3, 0.31],
  eyeY: 0.08,
  face(h, c) {
    const orange = c(0xd77a3e),
      white = c(0xf4efe6),
      dark = c(0x2a211d);
    part(CONE, orange, [0, -0.04, 0.37], [0.13, 0.3, 0.115], [PI / 2, 0, 0], h);
    part(CONE, white, [0, -0.085, 0.36], [0.1, 0.26, 0.07], [PI / 2, 0, 0], h);
    part(ICO0, dark, [0, -0.03, 0.52], [0.042, 0.038, 0.038], [0, 0, 0], h);
    for (const sx of [-1, 1]) {
      part(
        ICO1,
        white,
        [sx * 0.15, -0.08, 0.17],
        [0.13, 0.11, 0.12],
        [0, 0, 0],
        h,
      );
      part(
        CONE,
        orange,
        [sx * 0.18, 0.33, -0.03],
        [0.12, 0.26, 0.05],
        [0, 0, sx * -0.3],
        h,
      );
      part(
        CONE,
        c(0xf4efe6),
        [sx * 0.175, 0.31, 0.0],
        [0.065, 0.17, 0.02],
        [0, 0, sx * -0.3],
        h,
      );
      part(
        CONE,
        dark,
        [sx * 0.205, 0.42, -0.03],
        [0.055, 0.09, 0.055],
        [0, 0, sx * -0.3],
        h,
      );
    }
  },
  tail(t, c) {
    t.rotation.x = 0.35;
    part(
      ICO1,
      c(0xd2733a),
      [0, -0.06, -0.24],
      [0.17, 0.17, 0.3],
      [0.5, 0, 0],
      t,
    );
    part(ICO1, c(0xd2733a), [0, -0.2, -0.5], [0.15, 0.15, 0.2], [0.8, 0, 0], t);
    part(
      ICO1,
      c(0xf4efe6),
      [0, -0.29, -0.64],
      [0.1, 0.1, 0.12],
      [0.9, 0, 0],
      t,
    );
  },
} satisfies Species;
