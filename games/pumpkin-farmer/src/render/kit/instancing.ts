// Instanced meshes: a fixed list of items (instanced) and a fixed-capacity pool for dynamic content.
import * as THREE from "three";

export const dummy = new THREE.Object3D(),
  tmpC = new THREE.Color();
// The prototype's helper: one InstancedMesh for a list of items; set(item, dummy) poses each and may
// return a colour. Pass parent to add it (the prototype added straight to the scene).
export function instanced<T>(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: readonly T[],
  set: (item: T, d: THREE.Object3D, i: number) => number | void,
  cast = true,
  parent?: THREE.Object3D,
) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  im.count = items.length;
  items.forEach((it, i) => {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    const col = set(it, dummy, i);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    if (typeof col === "number") im.setColorAt(i, tmpC.setHex(col));
  });
  im.castShadow = cast;
  im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true;
  if (parent) parent.add(im);
  return im;
}
// A fixed-capacity instanced mesh for dynamic content; every slot starts hidden (zero scale).
export const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function pool(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  cap: number,
  cast = true,
  parent?: THREE.Object3D,
) {
  const im = new THREE.InstancedMesh(geo, mat, cap);
  for (let i = 0; i < cap; i++) {
    im.setMatrixAt(i, ZERO);
    im.setColorAt(i, tmpC.setHex(0xffffff));
  }
  im.castShadow = cast;
  im.receiveShadow = true;
  im.frustumCulled = false;
  if (parent) parent.add(im);
  return im;
}
export const hideAt = (im: THREE.InstancedMesh, i: number) =>
  im.setMatrixAt(i, ZERO);
export const setColorAt = (im: THREE.InstancedMesh, i: number, hex: number) =>
  im.setColorAt(i, tmpC.setHex(hex));
