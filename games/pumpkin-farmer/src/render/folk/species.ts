// The ten species: their colours, skulls, eyes, and the builders for their faces, tails and backs.
// Builders get (parent, c) where c(hex) is the (possibly greyed) cached material.
import type * as THREE from "three";
import { PI, part, taperTube, ICO0, ICO1, CYL, CONE, BOX } from "../kit.js";
import type { V3, C } from "../kit.js";

export const SPECIES_KEYS = [
  "possum",
  "skunk",
  "raccoon",
  "beaver",
  "coyote",
  "fox",
  "owl",
  "pelican",
  "otter",
  "seal",
];

/** The cached material for a colour, greyed when the character is old. */
export type Mat = (hex: number) => ReturnType<typeof C>;
type Build = (parent: THREE.Object3D, c: Mat, sp: Look) => void;

/** One of a species' coats (the harbor seals wear several). */
interface Coat {
  name: string;
  fur: number;
  belly: number;
  headC: number;
  limb: number;
  spot: number;
  spots: number;
  spotS?: number;
}

export interface Species {
  fur?: number;
  belly?: number;
  headC?: number;
  limb?: number;
  foot?: number;
  wing?: number;
  iris?: number;
  webbed?: boolean;
  flump?: boolean;
  skull?: V3;
  scale?: number;
  waddle?: number;
  eyeZ?: number;
  eyeY?: number;
  eyeX?: number;
  eyeS?: number;
  spot?: number;
  spots?: number;
  spotS?: number;
  coats?: Coat[];
  face: Build;
  tail?: Build;
  back?: Build;
}
/** A species with its coat and colour overrides applied: the fur is settled. */
export interface Look extends Species {
  fur: number;
}

export const SPECIES = {
  possum: {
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
  },
  skunk: {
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
      part(
        ICO1,
        c(0x2a2a30),
        [0, 0.52, -0.2],
        [0.23, 0.25, 0.21],
        [0, 0, 0],
        t,
      );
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
  },
  raccoon: {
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
  },
  // NEW: flat paddle tail, buck teeth, little round ears (Augustus Vance, Bea)
  beaver: {
    fur: 0x8a6446,
    belly: 0xc6a27c,
    limb: 0x5b4130,
    foot: 0x3f3128,
    webbed: true,
    skull: [0.35, 0.3, 0.32],
    face(h, c) {
      part(
        ICO1,
        c(0xc9a77f),
        [0, -0.08, 0.25],
        [0.17, 0.13, 0.14],
        [0, 0, 0],
        h,
      );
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
  },
  // NEW: long snout, tall ears, bushy black-tipped tail (Howlin' Hal, Howie, Big Tom)
  coyote: {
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
  },
  // NEW: white cheeks, black socks, big ears, huge white-tipped tail (Sasha, Sienna Vale, Ladybug Lady)
  fox: {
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
      part(
        CONE,
        orange,
        [0, -0.04, 0.37],
        [0.13, 0.3, 0.115],
        [PI / 2, 0, 0],
        h,
      );
      part(
        CONE,
        white,
        [0, -0.085, 0.36],
        [0.1, 0.26, 0.07],
        [PI / 2, 0, 0],
        h,
      );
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
      part(
        ICO1,
        c(0xd2733a),
        [0, -0.2, -0.5],
        [0.15, 0.15, 0.2],
        [0.8, 0, 0],
        t,
      );
      part(
        ICO1,
        c(0xf4efe6),
        [0, -0.29, -0.64],
        [0.1, 0.1, 0.12],
        [0.9, 0, 0],
        t,
      );
    },
  },
  // NEW: facial disc, big amber eyes, ear tufts, wings (Edna Hootley, Prof. Hoot)
  owl: {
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
      part(
        ICO1,
        c(0xe4d7bd),
        [0, 0.03, 0.18],
        [0.31, 0.25, 0.17],
        [0, 0, 0],
        h,
      );
      part(
        ICO1,
        c(0x6e5a42),
        [0, 0.13, 0.31],
        [0.05, 0.06, 0.03],
        [0, 0, 0],
        h,
      );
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
  },
  pelican: {
    fur: 0x8b7f70,
    belly: 0x6f6355,
    headC: 0xefe7cf,
    limb: 0x3c3c3c,
    wing: 0x6e6253,
    webbed: true,
    skull: [0.29, 0.28, 0.29],
    waddle: 0.12,
    face(h, c) {
      part(
        ICO1,
        c(0xe5c66b),
        [0, 0.21, 0.02],
        [0.17, 0.07, 0.17],
        [0, 0, 0],
        h,
      );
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
      part(
        ICO0,
        c(0xc4553a),
        [0, -0.1, 0.87],
        [0.04, 0.04, 0.05],
        [0, 0, 0],
        h,
      );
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
  },
  // sea otter: dark brown with a pale, grizzled face, a broad whiskery muzzle, tiny ears, a flat tapering tail
  otter: {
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
      part(
        BOX,
        c(0x3a2c24),
        [0, -0.16, 0.31],
        [0.06, 0.012, 0.02],
        [0, 0, 0],
        h,
      );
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
  },
  // harbor seal: the one species that doesn't walk on its hind legs. A long body propped on its front flippers, head
  // up, hind flippers trailing; it flumps (makeFlumper). No outer ears, a short dog-like muzzle, huge dark eyes. Harbor
  // seals come in many coats (the owner's photos from the harbor): each family wears one of COATS, pups like their mom.
  seal: {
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
      part(
        BOX,
        c(0x3a3634),
        [0, -0.15, 0.31],
        [0.05, 0.01, 0.02],
        [0, 0, 0],
        h,
      );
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
  },
} satisfies Record<string, Species>;
const SPECIES_BY_KEY: Record<string, Species> = SPECIES;
export const speciesOf = (key: string | undefined) =>
  key === undefined ? undefined : SPECIES_BY_KEY[key];

/** The species' settled look: its coat and colour overrides applied. */
export function resolveLook(s: Species, species: string): Look {
  if (s.fur === undefined) throw new Error(`${species} has no fur colour`);
  return { ...s, fur: s.fur };
}
