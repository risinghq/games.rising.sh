// What every rig shares: its options and shape, the baked eyes, and the seeded phase new rigs start from.
import * as THREE from "three";
import { rng, part, ICO0, ICO1 } from "../kit.js";
import type { AccSpec } from "./accessories.js";
import type { Look, Mat, Species } from "./species/index.js";

export const FOLK_SCALE = 1.25;

/** Every rig starts its walk and idle clocks at a random point; the draw order is the build order. */
const startOffsets = rng(1201);
export const randomStart = () => startOffsets.rand() * 10;

/** What a character is built from. `colors` overrides the species' palette; `coat` picks one of its coats. */
export interface FolkOpts {
  coat?: number;
  colors?: Partial<Species>;
  kid?: boolean;
  nested?: boolean;
  grey?: number;
  scale?: number;
  accessories?: AccSpec[];
}
/** How to pose a rig this frame; every field is optional. */
export interface AnimOpts {
  waddle?: number;
  hop?: boolean;
  look?: number;
  wave?: boolean;
  cheer?: boolean;
  armsFixed?: boolean;
  pull?: boolean;
  nod?: boolean;
}
/** The rig of a biped (or a seal): groups you position and turn, bones you may pose. +z is the face. */
export interface Folk {
  root: THREE.Group;
  body: THREE.Bone;
  head: THREE.Bone;
  tail: THREE.Bone;
  legs: [THREE.Bone, THREE.Bone];
  arms: [THREE.Bone, THREE.Bone];
  mesh: THREE.SkinnedMesh;
  species: string;
  kid: boolean;
  phase: number;
  t: number;
  /** Set by makeTownsfolk: the portrait key it was made for. */
  key?: string;
  animate(dt: number, speed?: number, o?: AnimOpts): void;
  dispose(): void;
}

export function eyes(head: THREE.Bone, sp: Look, c: Mat) {
  const eye = c(0x221f1d),
    shine = c(0xffffff),
    ez = sp.eyeZ ?? 0.29,
    ey = sp.eyeY ?? 0.05,
    ex = sp.eyeX ?? 0.12,
    es = sp.eyeS ?? 1;
  for (const sx of [-1, 1]) {
    if (sp.iris)
      part(
        ICO1,
        c(sp.iris),
        [sx * ex, ey, ez - 0.012],
        [0.075, 0.075, 0.03],
        [0, sx * 0.25, 0],
        head,
      );
    part(
      ICO0,
      eye,
      [sx * ex, ey, ez],
      [0.045 * es, 0.055 * es, 0.03],
      [0, 0, 0],
      head,
    );
    part(
      ICO0,
      shine,
      [sx * ex + 0.015 * es, ey + 0.025 * es, ez + 0.025],
      [0.014 * es, 0.014 * es, 0.01],
      [0, 0, 0],
      head,
    );
  }
}
/** A colour pulled toward grey by `k`, for old characters. */
export const greyed = (hex: number, k: number) =>
  k ? new THREE.Color(hex).lerp(new THREE.Color(0xc9c5bd), k).getHex() : hex;
