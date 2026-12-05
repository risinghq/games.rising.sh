import * as THREE from "three";
import {
  PI,
  clamp,
  lerp,
  damp,
  M,
  part,
  billboards,
  glowTex,
  BOX,
} from "../kit.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { WeighoffCtx, Part } from "./context.js";
import { SC, WM_HOME, smoothK } from "./constants.js";

const CIRCLE_SECONDS = 2.6; // the Weighmaster's lap round the scale
const LIGHT_LINGER = 0.4; // the beam fades out over this long after the lap

/** The Weighmaster's inspection: he circles the scale once with the flashlight, then stops facing her and the eyebrow does the talking. */
export function createInspection({ root, K }: WeighoffCtx) {
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff1b8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.7, 1, 12, 1, true).translate(0, -0.5, 0),
    beamMat,
  );
  beam.visible = false;
  root.add(beam);
  const spot = billboards(1, {
    map: glowTex(),
    blending: THREE.AdditiveBlending,
    color: 0xfff1c2,
  });
  spot.mesh.visible = false;
  root.add(spot.mesh);
  const wm = K.cast?.weighmaster;
  const brow = wm
    ? part(
        BOX,
        M(0x3a312a),
        [0.3, 0.3, 0.55],
        [0.22, 0.05, 0.06],
        [0, 0, -0.2],
        wm.head,
      )
    : null;
  const brow2 = wm
    ? part(
        BOX,
        M(0x3a312a),
        [-0.3, 0.3, 0.55],
        [0.22, 0.05, 0.06],
        [0, 0, 0.2],
        wm.head,
      )
    : null;
  if (brow && brow2) brow.castShadow = brow2.castShadow = false;
  let inspectT = -1;
  const down = new THREE.Vector3(0, -1, 0);

  const raiseBrows = (up: number, rate: number, dt: number) => {
    if (!brow || !brow2) return;
    brow.position.y = lerp(brow.position.y, 0.3 + up, damp(dt, rate));
    brow2.position.y = lerp(brow2.position.y, 0.3 + up * 0.4, damp(dt, rate));
  };

  function circle(wmRoot: THREE.Object3D) {
    const a = -0.9 + smoothK(clamp(inspectT / CIRCLE_SECONDS, 0, 1)) * PI * 2,
      R = 2.3;
    wmRoot.position.x = SC.x + Math.cos(a) * R;
    wmRoot.position.z = SC.z + Math.sin(a) * R;
    wmRoot.rotation.y = Math.atan2(
      SC.x - wmRoot.position.x,
      SC.z - wmRoot.position.z,
    );
  }

  function shineLight(wmRoot: THREE.Object3D, t: number) {
    const hx = wmRoot.position.x + (SC.x - wmRoot.position.x) * 0.25,
      hz = wmRoot.position.z + (SC.z - wmRoot.position.z) * 0.25,
      hy = 2.6;
    const sx = SC.x + Math.sin(t * 2.3) * 0.5,
      sz = SC.z + Math.cos(t * 1.7) * 0.5,
      sy = 0.8;
    beam.position.set(hx, hy, hz);
    const dir = new THREE.Vector3(sx - hx, sy - hy, sz - hz);
    beam.scale.set(1, dir.length(), 1);
    beam.quaternion.setFromUnitVectors(down, dir.normalize());
    beamMat.opacity =
      0.22 * (1 - clamp((inspectT - CIRCLE_SECONDS) / LIGHT_LINGER, 0, 1));
    spot.set(0, sx, sy, sz, 1.6, 1.6, 0.75);
    spot.commit();
  }

  function sync(st: WeighoffStep, dt: number, t: number) {
    if (!wm) return;
    if (st.k !== "inspect") {
      beam.visible = spot.mesh.visible = false;
      if (inspectT >= 0) {
        wm.root.position.x = WM_HOME.x;
        wm.root.position.z = WM_HOME.z;
        wm.root.rotation.y = WM_HOME.yaw;
        inspectT = -1;
      }
      raiseBrows(0, 4, dt);
      return;
    }
    inspectT += dt;
    circle(wm.root);
    const lit = inspectT < CIRCLE_SECONDS + LIGHT_LINGER;
    beam.visible = spot.mesh.visible = lit;
    if (lit) shineLight(wm.root, t);
    if (inspectT > CIRCLE_SECONDS)
      raiseBrows(
        st.brow === "up" ? 0.14 : st.brow === "slight" ? 0.06 : 0,
        8,
        dt,
      );
  }

  return {
    sync,
    begin() {
      inspectT = 0;
    },
    hide() {
      beam.visible = spot.mesh.visible = false;
      if (brow && brow2) brow.position.y = brow2.position.y = 0.3;
    },
    dispose() {
      brow?.parent?.remove(brow);
      brow2?.parent?.remove(brow2);
    },
  } satisfies Part;
}
