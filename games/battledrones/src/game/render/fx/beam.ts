import * as THREE from "three";
import { glowMat } from "../../three/materials";
import type { P3, View } from "../../three/view";

const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
const up = new THREE.Vector3(0, 1, 0);

/**
 * A glowing beam between two points that fades over `dur` ms: a white-hot
 * core in a sheath of the beam's colour. The sheath is alpha-blended, not
 * additive, so a blue or red laser keeps its team colour over bright sand
 * and snow instead of washing out to white.
 */
export function fireBeam(
  v: View,
  from: P3,
  to: P3,
  tint: number,
  width: number,
  dur: number,
): void {
  const a = new THREE.Vector3(from.x, from.h, from.y);
  const b = new THREE.Vector3(to.x, to.h, to.y);
  const len = a.distanceTo(b);
  if (len < 0.01) return;
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
  const parts: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; o: number }[] =
    [];
  for (const [r, o, col] of [
    [width * 0.017, 0.62, tint],
    [width * 0.007, 1, 0xffffff],
  ] as const) {
    const mat = glowMat(col, o);
    if (col !== 0xffffff) mat.blending = THREE.NormalBlending;
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.copy(a).addScaledVector(dir, len / 2);
    m.quaternion.copy(q);
    m.scale.set(r, len, r);
    m.renderOrder = col === 0xffffff ? 7.1 : 7; // core over its sheath
    v.scene.add(m);
    parts.push({ m, mat, o });
  }
  v.tweens.add({
    dur,
    update: (k) => {
      for (const p of parts) {
        p.mat.opacity = p.o * (1 - k * k);
        p.m.scale.x = p.m.scale.z = p.m.scale.x * (1 - k * 0.02);
      }
    },
    done: () => {
      for (const p of parts) {
        v.scene.remove(p.m);
        p.mat.dispose();
      }
    },
  });
}
