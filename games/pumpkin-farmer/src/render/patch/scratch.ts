// Shared scratch objects: every draw call composes a matrix through them and keeps none.
import * as THREE from "three";

export const tmpC = new THREE.Color(),
  tmpC2 = new THREE.Color();
export const m4 = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  e = new THREE.Euler(),
  p = new THREE.Vector3(),
  sc = new THREE.Vector3();
export const mixHex = (a: number, b: number, k: number) =>
  tmpC.setHex(a).lerp(tmpC2.setHex(b), k);
