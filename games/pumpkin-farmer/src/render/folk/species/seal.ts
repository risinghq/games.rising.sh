// harbor seal: the one species that doesn't walk on its hind legs. A long body propped on its front flippers, head
// up, hind flippers trailing; it flumps (makeFlumper). No outer ears, a short dog-like muzzle, huge dark eyes. Harbor
// seals come in many coats (the owner's photos from the harbor): each family wears one of COATS, pups like their mom.
import { PI, part, ICO0, ICO1, CYL, BOX } from "../../kit.js";
import type { Species } from "./types.js";

export const seal = {
  flump: true,
  skull: [0.3, 0.28, 0.31],
  eyeZ: 0.255,
  eyeY: 0.06,
  eyeX: 0.12,
  eyeS: 1.45,
  waddle: 0,
  coats: [
    {
      name: "silver",
      fur: 0xd9d5cc,
      belly: 0xe6e2da,
      headC: 0xd6d2c9,
      limb: 0xb8b3a9,
      spot: 0x2f2d2b,
      spots: 46,
    },
    {
      name: "sandy",
      fur: 0xc9a77d,
      belly: 0xd8bc94,
      headC: 0xcdab81,
      limb: 0xa98a64,
      spot: 0,
      spots: 0,
    },
    {
      name: "charcoal",
      fur: 0x4c4a47,
      belly: 0x6b6865,
      headC: 0x5a5855,
      limb: 0x3d3b39,
      spot: 0xcdc8bc,
      spots: 90,
      spotS: 0.6,
    },
    {
      name: "grey",
      fur: 0xaeaba4,
      belly: 0xc8c5bd,
      headC: 0xb6b3ac,
      limb: 0x8b8883,
      spot: 0x585552,
      spots: 34,
    },
    {
      name: "cocoa",
      fur: 0x7e6651,
      belly: 0x957d65,
      headC: 0x856d57,
      limb: 0x65513f,
      spot: 0x4e3e31,
      spots: 16,
    },
  ],
  face(h, c, sp) {
    part(
      ICO1,
      c(sp.belly ?? sp.fur),
      [0, -0.08, 0.24],
      [0.15, 0.11, 0.12],
      [0, 0, 0],
      h,
    ); // muzzle
    part(
      ICO0,
      c(0x2b2a29),
      [0, -0.03, 0.35],
      [0.055, 0.032, 0.03],
      [0, 0, 0],
      h,
    ); // V nostrils
    part(BOX, c(0x3a3634), [0, -0.15, 0.31], [0.05, 0.01, 0.02], [0, 0, 0], h);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++)
        part(
          CYL,
          c(0xf2efe6),
          [sx * 0.17, -0.08 - k * 0.025, 0.27],
          [0.005, 0.16, 0.005],
          [0, 0, sx * (PI / 2 - 0.12 + k * 0.12)],
          h,
        );
      part(
        ICO0,
        c(0x3a3836),
        [sx * 0.27, 0.06, -0.05],
        [0.018, 0.018, 0.01],
        [0, 0, 0],
        h,
      ); // ear holes
    }
  },
} satisfies Species;
