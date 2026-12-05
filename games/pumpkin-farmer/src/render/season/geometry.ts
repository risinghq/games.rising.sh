// One merged, vertex-coloured geometry from boxes and cylinders, for the cars and wagons.
import * as THREE from "three";
import { prepGeo, mergeGeometries, CYL8 } from "../kit.js";

/** [geo, color, pos, scale, rot] */
export type Part = [
  geo: THREE.BufferGeometry,
  col: THREE.ColorRepresentation | undefined,
  p: [number, number, number],
  s: [number, number, number],
  r?: [number, number, number],
];

export function build(parts: Part[]): THREE.BufferGeometry {
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  const merged = mergeGeometries(
    parts.map(([g, col, p, s, r = [0, 0, 0]]) =>
      prepGeo(
        g,
        m.compose(
          new THREE.Vector3(...p),
          q.setFromEuler(e.set(...r)),
          new THREE.Vector3(...s),
        ),
        new THREE.Color(col),
      ),
    ),
  );
  if (!merged) throw new Error("season: merge failed");
  return merged;
}

export const WHEELS = (dx: number, dz: number, r: number, w: number): Part[] =>
  (
    [
      [-dx, -dz],
      [dx, -dz],
      [-dx, dz],
      [dx, dz],
    ] satisfies [number, number][]
  ).map(([x, z]): Part => [
    CYL8,
    0x2d2a28,
    [x, r, z],
    [r, w, r],
    [Math.PI / 2, 0, 0],
  ]);
