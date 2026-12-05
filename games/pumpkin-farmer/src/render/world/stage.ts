// What every scene builder is handed: the group it adds to, the group that is merged into one mesh per material, and
// the helpers for tappable heroes and night glows.
import type * as THREE from "three";

export type XZ = [number, number];
export type N4 = [number, number, number, number];
export type N5 = [number, number, number, number, number];

export interface Stage {
  root: THREE.Group;
  /** Merged by material when the world is assembled (kit.mergeStatic). */
  statics: THREE.Group;
  /** A tappable group at a position, squashable by id. Merge its parts with mergeLocal. */
  hero(id: string, x: number, y: number, z: number, ry?: number): THREE.Group;
  /** An additive night billboard: x, y, z, size, strength. */
  glow(x: number, y: number, z: number, size: number, strength?: number): void;
}

export const noShadow = <T extends THREE.Mesh>(m: T): T => (
  (m.castShadow = false),
  m
);
