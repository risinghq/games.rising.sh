import { part, ICO0, ICO1, BOX } from "../../kit.js";
import type { Species } from "./types.js";

export const pelican = {
  fur: 0x8b7f70,
  belly: 0x6f6355,
  headC: 0xefe7cf,
  limb: 0x3c3c3c,
  wing: 0x6e6253,
  webbed: true,
  skull: [0.29, 0.28, 0.29],
  waddle: 0.12,
  face(h, c) {
    part(ICO1, c(0xe5c66b), [0, 0.21, 0.02], [0.17, 0.07, 0.17], [0, 0, 0], h);
    part(
      ICO1,
      c(0x5a4030),
      [0, -0.12, -0.19],
      [0.13, 0.22, 0.1],
      [0.3, 0, 0],
      h,
    );
    part(
      BOX,
      c(0xc2a37e),
      [0, -0.05, 0.56],
      [0.1, 0.05, 0.62],
      [0.12, 0, 0],
      h,
    );
    part(ICO0, c(0xc4553a), [0, -0.1, 0.87], [0.04, 0.04, 0.05], [0, 0, 0], h);
    part(
      ICO1,
      c(0x5e5a55),
      [0, -0.15, 0.48],
      [0.07, 0.07, 0.25],
      [0.12, 0, 0],
      h,
    );
  },
  tail(t, c) {
    part(
      ICO1,
      c(0x5e5346),
      [0, 0.05, -0.08],
      [0.16, 0.05, 0.16],
      [0.3, 0, 0],
      t,
    );
  },
} satisfies Species;
