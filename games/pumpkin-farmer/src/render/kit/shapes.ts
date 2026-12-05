// Unit geometries and the small mesh builders on them.
import * as THREE from "three";
import { lerp } from "./math.js";

export const ICO0 = new THREE.IcosahedronGeometry(1, 0);
export const ICO1 = new THREE.IcosahedronGeometry(1, 1);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 6);
export const CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8);
export const CONE = new THREE.ConeGeometry(1, 1, 6);
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const UNIT = new Set<THREE.BufferGeometry>([
  ICO0,
  ICO1,
  CYL,
  CYL8,
  CONE,
  BOX,
]);

export type V3 = [number, number, number];
export function part(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  p: V3 = [0, 0, 0],
  s: V3 = [1, 1, 1],
  r: V3 = [0, 0, 0],
  parent?: THREE.Object3D,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.scale.set(...s);
  m.rotation.set(...r);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

// A tube that tapers from r0 to r1 along a Catmull-Rom curve (tails, the Weighmaster's nose).
export function taperTube(
  points: V3[],
  r0: number,
  r1: number,
  mat: THREE.Material,
  parent?: THREE.Object3D,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  );
  const segs = 20,
    rad = 5,
    g = new THREE.TubeGeometry(curve, segs, 1, rad, false),
    p = g.getAttribute("position");
  for (let i = 0; i <= segs; i++) {
    const c = curve.getPointAt(i / segs),
      r = lerp(r0, r1, i / segs);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      p.setXYZ(
        k,
        c.x + (p.getX(k) - c.x) * r,
        c.y + (p.getY(k) - c.y) * r,
        c.z + (p.getZ(k) - c.z) * r,
      );
    }
  }
  g.computeVertexNormals();
  return part(g, mat, [0, 0, 0], [1, 1, 1], [0, 0, 0], parent);
}
