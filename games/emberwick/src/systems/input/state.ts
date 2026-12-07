// ---- input state: held keys, pointer gestures, and the screen-to-ground ray ----
import * as THREE from "three";
import { PI, V3, clamp } from "../../core/shared.js";
import { camera, renderer, scene } from "../../registry/scene.js";
import type { ActorInput } from "../particles.js";
import { CAM } from "../../registry/cam.js";

// Tuning shared by the keyboard, wheel and pointer handlers.
const CAMERA_DISTANCE_MIN = 10;
const CAMERA_DISTANCE_MAX = 44;
export const CAMERA_TURN_STEP = PI / 4;
const GROUND_RAY_EPSILON = 1e-4;

export const KEYS = new Set<string>();
export const INPUT: ActorInput = {
  jx: 0,
  jy: 0,
  joy: null,
  drag: null,
  target: null,
  goal: null,
  run: false,
  mx: -1,
  my: -1,
  mT: -99,
};

// The ring that flashes where a click sent the player.
export const marker = (() => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.4, 24).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  ring.renderOrder = 8;
  scene.add(ring);
  return ring;
})();

const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

// Where the pointer's ray meets the horizontal plane at height `y`, or null when the ray
// runs parallel to it or points away.
export function screenToGround(cx: number, cy: number, y: number) {
  const r = renderer.domElement.getBoundingClientRect();
  _ndc.set(
    ((cx - r.left) / r.width) * 2 - 1,
    -((cy - r.top) / r.height) * 2 + 1,
  );
  _ray.setFromCamera(_ndc, camera);
  const o = _ray.ray.origin;
  const d = _ray.ray.direction;
  if (Math.abs(d.y) < GROUND_RAY_EPSILON) return null;
  const t = (y - o.y) / d.y;
  if (t < 0) return null;
  return new V3(o.x + d.x * t, y, o.z + d.z * t);
}

export function zoomCamera(factor: number) {
  CAM.distT = clamp(
    CAM.distT * factor,
    CAMERA_DISTANCE_MIN,
    CAMERA_DISTANCE_MAX,
  );
}
