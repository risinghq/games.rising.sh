import * as THREE from "three";
import type { Faction } from "../sim/types";


/**
 * A model on its pad, and how it plays each of its animations. `step` poses
 * it `t` seconds into animation `anim` (`dt` since the last frame) and says
 * how fast it is going (tiles/s, x east and z south), for the pad to scroll
 * under it: the model stays at the centre, so moving means the ground moves.
 */
export interface Model {
  root: THREE.Object3D;
  /** Its animations, the one it opens on first. */
  anims: string[];
  step(anim: string, t: number, dt: number): [number, number];
  dispose?(): void;
  /** Belongs to no side: no Blue/Red buttons. */
  neutral?: boolean;
}

export const LASER_TINT: Record<Faction, number> = { blue: 0x7fd4ff, red: 0xff6a4a, green: 0x8affa6, purple: 0xd6a4ff }; // (render/fx/fx.ts)
export const FLASH = 0xffd27a;

/** How high aircraft hover over the pad (the map's AIR_H, brought down so they stay in the frame with their shadow). */
export const AIR_Y = 0.75;

export const smooth = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const v3 = new THREE.Vector3();
export const fwd = new THREE.Vector3();
export const quat = new THREE.Quaternion();

/** Fires on a clock: true once every `every` seconds of `t`, starting at once. */
export function shots(): (t: number, every: number) => boolean {
  let next = 0;
  return (t, every) => {
    if (t < next - every) next = 0; // the animation restarted
    if (t < next) return false;
    next = Math.max(next + every, t);
    return true;
  };
}
