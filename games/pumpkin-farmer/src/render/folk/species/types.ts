// The shape of a species: its colours, skull, eyes and the builders for its face, tail and back.
import type * as THREE from "three";
import type { V3, C } from "../../kit.js";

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
