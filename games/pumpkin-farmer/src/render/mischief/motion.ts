// Pure motion helpers shared by every visitor.
import type * as THREE from "three";

/** The camera's glide (ui/mischief.js) before the visitor's animation. */
export const LOOK_DELAY = 0.6;
export const SPEED = { walk: 1.1, trot: 2.2, run: 4.5, float: 0.9, flump: 0.7 };

export const turnTo = (
  o: THREE.Group<THREE.Object3DEventMap>,
  a: number,
  k: number,
) => {
  const d = Math.atan2(Math.sin(a - o.rotation.y), Math.cos(a - o.rotation.y));
  o.rotation.y += d * k;
};

/** How far through the visitor's one animation after a ✦ tap (0 .. 1), or -1. */
export function lookK(a: { look: number }, dt: number, dur = 1.6) {
  if (a.look < 0) return -1;
  a.look += dt;
  if (a.look < LOOK_DELAY) return -1;
  const k = (a.look - LOOK_DELAY) / dur;
  if (k >= 1) {
    a.look = -1;
    return -1;
  }
  return k;
}
