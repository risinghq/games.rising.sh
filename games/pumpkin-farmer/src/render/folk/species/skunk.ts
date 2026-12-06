import { PI, part, ICO0, ICO1, CONE } from "../../kit.js";
import type { Species } from "./types.js";

export const skunk = {
  fur: 0x2a2a30,
  limb: 0x232328,
  face(h, c) {
    part(
      CONE,
      c(0x2a2a30),
      [0, -0.07, 0.34],
      [0.12, 0.24, 0.12],
      [PI / 2, 0, 0],
      h,
    );
    part(
      ICO0,
      c(0x5a4148),
      [0, -0.07, 0.47],
      [0.045, 0.04, 0.04],
      [0, 0, 0],
      h,
    );
    part(
      ICO1,
      c(0xf3f0e8),
      [0, 0.12, 0.21],
      [0.055, 0.2, 0.13],
      [-0.75, 0, 0],
      h,
    );
    for (const sx of [-1, 1])
      part(
        ICO1,
        c(0x2a2a30),
        [sx * 0.2, 0.25, 0],
        [0.08, 0.08, 0.04],
        [0, 0, 0],
        h,
      );
  },
  tail(t, c) {
    part(ICO1, c(0x2a2a30), [0, 0.2, -0.12], [0.2, 0.26, 0.19], [0, 0, 0], t);
    part(ICO1, c(0x2a2a30), [0, 0.52, -0.2], [0.23, 0.25, 0.21], [0, 0, 0], t);
    part(ICO1, c(0x2a2a30), [0, 0.8, -0.1], [0.19, 0.19, 0.18], [0, 0, 0], t);
    part(
      ICO1,
      c(0xf3f0e8),
      [0, 0.5, -0.36],
      [0.085, 0.42, 0.075],
      [-0.15, 0, 0],
      t,
    );
  },
  back(b, c) {
    part(
      ICO1,
      c(0xf3f0e8),
      [0, 0.68, -0.17],
      [0.09, 0.3, 0.12],
      [0.2, 0, 0],
      b,
    );
  },
} satisfies Species;
