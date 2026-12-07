import { PI, V3 } from "../core/shared.js";
import type { ActorCam } from "../systems/particles.js";

// The camera rig's state. updateCamera() in systems/camera.ts owns the writes.
export const CAM: ActorCam = {
  yaw: PI / 4,
  yawT: PI / 4,
  pitch: 0.92,
  dist: 21,
  distT: 21,
  tgt: new V3(),
  intro: true,
  introA: 0.6,
  inK: 0,
  focus: null,
  talk: null,
  shake: 0,
  dlgK: 0,
  _dlgEl: null,
};
