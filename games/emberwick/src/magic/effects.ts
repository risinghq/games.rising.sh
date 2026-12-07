import * as THREE from "three";
import { PI, lerp } from "../core/shared.js";
import { addEmitter, emitters } from "../core/emitters.js";
import { scene } from "../registry/scene.js";
import { UG } from "../under/state.js";
import { MAGIC } from "../core/magic-config.js";

// ---- effect helpers: expanding rings, flashes --------------------------------------------------------------------------
const RING_GEO = new THREE.RingGeometry(0.92, 1, 64).rotateX(-PI / 2);
export function ring(
  x: number,
  y: number,
  z: number,
  r0: number,
  r1: number,
  dur: number,
  c: number,
): void {
  const m = new THREE.Mesh(
    RING_GEO,
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  m.position.set(x, y, z);
  m.scale.setScalar(r0);
  m.renderOrder = 9;
  m.frustumCulled = false;
  scene.add(m);
  MAGIC.rings.push({ m, r0, r1, dur, t: 0 });
}
export function flash(
  x: number,
  y: number,
  z: number,
  c: number,
  int: number,
  range: number,
  dur: number,
): void {
  const e = addEmitter(x, y, z, {
    color: c,
    int,
    range,
    flick: 0,
    glow: 0,
    prio: 9,
    ug: !!UG.zone,
    zone: UG.zone,
  });
  e.dynamic = true;
  e.p.set(x, y, z);
  MAGIC.rings.push({ e, int, dur, t: 0 });
}
export function updateRings(dt: number): void {
  for (let i = MAGIC.rings.length - 1; i >= 0; i--) {
    const r = MAGIC.rings[i]!;
    r.t += dt;
    const u = Math.min(1, r.t / r.dur);
    if (r.m) {
      r.m.scale.setScalar(lerp(r.r0 ?? 0, r.r1 ?? 0, 1 - (1 - u) * (1 - u)));
      r.m.material.opacity = 0.9 * (1 - u);
    }
    if (r.e) r.e.int = (r.int ?? 0) * (1 - u);
    if (u >= 1) {
      if (r.m) {
        scene.remove(r.m);
        r.m.material.dispose();
      }
      if (r.e) {
        r.e.on = 0;
        emitters.splice(emitters.indexOf(r.e), 1);
      }
      MAGIC.rings.splice(i, 1);
    }
  }
}
