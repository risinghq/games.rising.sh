// [B] Biscuit runs a newly sown row, end to end, and comes back to where he was (the cast lets him go after).
import * as THREE from "three";
import { clamp, lerp } from "../kit.js";
import { ROWS } from "../../sim/layout.js";
import type { Kit } from "../types.js";

const SPEED = 6.5;

export function createBiscuitRun(K: Kit) {
  let t = -1,
    len = 0,
    path: THREE.Vector3[] | null = null;
  const finish = () => {
    t = -1;
    K.cast.hold("biscuit", false);
  };
  return {
    start(z: number) {
      const dog = K.cast?.biscuit;
      if (!dog || t >= 0) return;
      const home = dog.root.position.clone();
      path = [
        home,
        new THREE.Vector3(ROWS.x0 - 0.3, 0, z + 0.42),
        new THREE.Vector3(ROWS.x1 + 0.3, 0, z + 0.42),
        home.clone(),
      ];
      const legs = path;
      len = legs
        .slice(1)
        .reduce((a, x, i) => a + x.distanceTo(legs[i] ?? x), 0);
      t = 0;
      K.cast.hold("biscuit", true);
    },
    step(dt: number) {
      if (t < 0) return;
      const dog = K.cast?.biscuit;
      if (!dog || !path) return;
      t += dt;
      let d = Math.min(len, t * SPEED),
        i = 0;
      while (i < path.length - 2) {
        const a0 = path[i],
          b0 = path[i + 1];
        if (!a0 || !b0 || d <= a0.distanceTo(b0)) break;
        d -= a0.distanceTo(b0);
        i++;
      }
      const a = path[i],
        b = path[i + 1];
      if (!a || !b) {
        finish();
        return;
      }
      const k = clamp(d / Math.max(1e-3, a.distanceTo(b)), 0, 1),
        x = lerp(a.x, b.x, k),
        z = lerp(a.z, b.z, k);
      dog.root.position.set(x, K.world?.heightAt?.(x, z) ?? 0, z);
      dog.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      dog.animate(dt, SPEED, { happy: true });
      if (t * SPEED >= len) finish();
    },
    release() {
      if (t >= 0) K.cast?.hold?.("biscuit", false);
    },
  };
}
export type BiscuitRun = ReturnType<typeof createBiscuitRun>;
