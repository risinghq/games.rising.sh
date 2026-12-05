import * as THREE from "three";
import { PI, clamp, M, pool, hideAt, dummy } from "../kit.js";
import type { GiantContext, GiantFrame } from "./types.js";

const MAX_BEES = 8;

/** The bees out at dawn, around her flower while the dawn card is up: 8 on a clear dawn, 1 in fog. One instanced cloud, one draw call. */
export function createDawnBees(
  { root, random }: GiantContext,
  flower: THREE.Vector3,
) {
  const geometry = new THREE.SphereGeometry(0.07, 6, 4).scale(1.3, 0.9, 0.9);
  const bees = pool(
    geometry,
    M(0xf2c14e, { emissive: 0x3a2a00, emissiveIntensity: 0.25 }),
    MAX_BEES,
    false,
    root,
  );
  const orbits = Array.from({ length: MAX_BEES }, (_, i) => ({
    phase: (i / MAX_BEES) * PI * 2,
    radius: random.rr(0.35, 0.8),
    height: random.rr(0.35, 0.9),
    speed: random.rr(1.6, 3.2),
  }));
  let shown = -1;

  return {
    sync({ state, legend, stage, elapsedTime }: GiantFrame) {
      const card = state?.story?.cards?.[0];
      const pollinating =
        !legend && stage === "flower" && card?.kind === "pollinate"
          ? card
          : null;
      const count = pollinating
        ? clamp(pollinating.data.bees | 0, 0, MAX_BEES)
        : 0;
      bees.visible = count > 0;
      if (!count && shown === 0) return;
      shown = count;
      for (const [i, orbit] of orbits.entries()) {
        if (i >= count) {
          hideAt(bees, i);
          continue;
        }
        const angle =
          orbit.phase + elapsedTime * orbit.speed * (i % 2 ? 1 : -1);
        dummy.position.set(
          flower.x + Math.cos(angle) * orbit.radius,
          flower.y + orbit.height + Math.sin(elapsedTime * 7 + i) * 0.05,
          flower.z + Math.sin(angle) * orbit.radius,
        );
        dummy.rotation.set(0, -angle, 0);
        dummy.scale.setScalar(count === 1 ? 1.6 : 1); // one lonely bee is easy to spot
        dummy.updateMatrix();
        bees.setMatrixAt(i, dummy.matrix);
      }
      bees.instanceMatrix.needsUpdate = true;
    },
  };
}
