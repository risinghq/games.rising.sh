// The bees on the scarecrow's hat: a look-only swarm (year 1, before the honey lesson).
import * as THREE from "three";
import { M, ICO0, pool, hideAt } from "../kit.js";

const BEES = 22;

export function createBees(root: THREE.Group) {
  const bees = pool(
    ICO0,
    M(0xe8b64a, { emissive: 0x3a2600, emissiveIntensity: 0.3 }),
    BEES,
    false,
    root,
  );
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    sc = new THREE.Vector3();
  return {
    /** Circle the spot, or hide the swarm when there is none. */
    sync(at: { x: number; y: number; z: number } | null, t: number) {
      for (let i = 0; i < BEES; i++) {
        if (!at) {
          hideAt(bees, i);
          continue;
        }
        const a = t * (2.2 + (i % 5) * 0.4) + i * 2.4,
          rr = 0.25 + (i % 4) * 0.08,
          y = at.y + 0.25 + Math.sin(a * 1.7 + i) * 0.18;
        bees.setMatrixAt(
          i,
          m.compose(
            p.set(at.x + Math.cos(a) * rr, y, at.z + Math.sin(a * 1.1) * rr),
            q.identity(),
            sc.setScalar(0.055),
          ),
        );
      }
      bees.instanceMatrix.needsUpdate = true;
      bees.visible = !!at;
    },
    dispose() {
      bees.dispose();
    },
  };
}
