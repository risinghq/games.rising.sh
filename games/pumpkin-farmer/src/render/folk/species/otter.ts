// sea otter: dark brown with a pale, grizzled face, a broad whiskery muzzle, tiny ears, a flat tapering tail
import { PI, part, ICO1, CYL, BOX } from "../../kit.js";
import type { Species } from "./types.js";

export const otter = {
  fur: 0x5e4535,
  belly: 0x6f5444,
  headC: 0xc9b9a0,
  limb: 0x47342a,
  foot: 0x3a2c24,
  webbed: true,
  skull: [0.35, 0.3, 0.32],
  eyeZ: 0.285,
  eyeY: 0.07,
  eyeX: 0.13,
  waddle: 0.07,
  face(h, c) {
    const pale = c(0xe2d6c1);
    for (const sx of [-1, 1]) {
      part(
        ICO1,
        pale,
        [sx * 0.075, -0.09, 0.27],
        [0.11, 0.09, 0.1],
        [0, 0, 0],
        h,
      ); // whisker pads
      for (let k = 0; k < 3; k++)
        part(
          CYL,
          c(0xf4efe6),
          [sx * 0.2, -0.08 - k * 0.03, 0.3],
          [0.006, 0.18, 0.006],
          [0, 0, sx * (PI / 2 - 0.1 + k * 0.12)],
          h,
        );
      part(
        ICO1,
        c(0x6e5444),
        [sx * 0.27, 0.12, -0.05],
        [0.055, 0.05, 0.035],
        [0, 0, 0],
        h,
      ); // little ears
    }
    part(
      ICO1,
      c(0x2a211c),
      [0, -0.03, 0.35],
      [0.07, 0.05, 0.045],
      [0, 0, 0],
      h,
    ); // big nose
    part(BOX, c(0x3a2c24), [0, -0.16, 0.31], [0.06, 0.012, 0.02], [0, 0, 0], h);
  },
  tail(t, c) {
    part(
      ICO1,
      c(0x4e392c),
      [0, -0.22, -0.22],
      [0.12, 0.05, 0.3],
      [-0.55, 0, 0],
      t,
    );
  },
} satisfies Species;
