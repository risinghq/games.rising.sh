// Biscuit, lent by the cast (K.cast.hold): one visitor at a time holds him and walks him about.
import * as THREE from "three";
import { lerp, damp } from "../kit.js";
import type { Pt } from "../../sim/layout.js";
import type { Kit } from "../types.js";
import { SPEED, turnTo } from "./motion.js";

export type Biscuit = ReturnType<typeof createBiscuit>;
type DogOpts = { face?: Pt; sit?: boolean; happy?: boolean; sniff?: boolean };

export function createBiscuit(
  K: Kit,
  ground: (x: number, z: number) => number,
) {
  const dog = { pos: new THREE.Vector3(), vel: 0, goal: null, sit: false };
  let by: string | null = null; // who holds him now: 'dig' | 'seal' | 'otter' | 'herd'
  return {
    dog,
    get by() {
      return by;
    },
    take(who: string) {
      const b = K.cast?.biscuit;
      if (!b) return null;
      if (by !== who) {
        if (!by) dog.pos.copy(b.root.position);
        by = who;
        K.cast.hold("biscuit", true);
      }
      return b;
    },
    free(who: string) {
      if (by === who) {
        by = null;
        K.cast?.hold("biscuit", false);
      }
    },
    /** Trot toward (x, z); true once there. */
    to(
      x: number,
      z: number,
      dt: number,
      speed = SPEED.trot,
      opts: DogOpts = {},
    ) {
      const b = K.cast.biscuit,
        dx = x - dog.pos.x,
        dz = z - dog.pos.z,
        d = Math.hypot(dx, dz);
      let v = 0;
      if (d > 0.05) {
        const s = Math.min(d, speed * dt);
        dog.pos.x += (dx / d) * s;
        dog.pos.z += (dz / d) * s;
        v = s / Math.max(dt, 1e-4);
        turnTo(b.root, Math.atan2(dx, dz), damp(dt, 10));
      } else if (opts.face)
        turnTo(
          b.root,
          Math.atan2(opts.face.x - dog.pos.x, opts.face.z - dog.pos.z),
          damp(dt, 4),
        );
      dog.vel = lerp(dog.vel, v, damp(dt, 12));
      b.root.position.set(dog.pos.x, ground(dog.pos.x, dog.pos.z), dog.pos.z);
      b.animate(dt, dog.vel, {
        sit: d <= 0.05 && opts.sit,
        happy: opts.happy ?? true,
        sniff: opts.sniff && d <= 0.05,
      });
      return d <= 0.05;
    },
  };
}
