import * as THREE from "three";
import { BIRDS, type Bird } from "../data.js";
import type { Variant } from "../differences/types.js";
import { TAU, UP, V3, lin } from "../util.js";

/* Shared parts for the hand-built decor models. Local frame: +Z faces
   outward, toward the viewer; +Y is up. */

export interface MaterialOptions extends THREE.MeshStandardMaterialParameters {
  emissive?: string;
  emissiveIntensity?: number;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();

/* A cached matte material from a sRGB hex; the cache key is the colour plus
   options, so models that share a look share the material. */
export function dm(hex: string, options: MaterialOptions = {}) {
  const key = hex + "|" + JSON.stringify(options);
  const cached = materials.get(key);
  if (cached) return cached;
  const { emissive, emissiveIntensity, ...params } = options;
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    metalness: 0,
    ...params,
  });
  material.color = lin(hex);
  if (emissive) {
    material.emissive = lin(emissive);
    material.emissiveIntensity = emissiveIntensity || 1;
  }
  materials.set(key, material);
  return material;
}

/* Geometry every model reuses. `userData.shared` stops tree disposal from
   freeing it. */
const geometries = new Map<string, THREE.BufferGeometry>();

export function sharedGeometry(key: string, make: () => THREE.BufferGeometry) {
  let geometry = geometries.get(key);
  if (!geometry) {
    geometry = make();
    geometry.userData.shared = true;
    geometries.set(key, geometry);
  }
  return geometry;
}

export const gSphere = () =>
  sharedGeometry("sphere", () => new THREE.SphereGeometry(1, 16, 12));
export const gLowSphere = () =>
  sharedGeometry("lsphere", () => new THREE.IcosahedronGeometry(1, 1));
export const gCone = () =>
  sharedGeometry("cone", () => new THREE.ConeGeometry(1, 1, 10));
export const gCyl = () =>
  sharedGeometry("cyl", () => new THREE.CylinderGeometry(1, 1, 1, 10));
export const gBox = () =>
  sharedGeometry("box", () => new THREE.BoxGeometry(1, 1, 1));
export const gHalf = () =>
  sharedGeometry(
    "half",
    () => new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2),
  );
export const gDisc = () =>
  sharedGeometry("disc", () => new THREE.CircleGeometry(1, 20));

type Triple = readonly [number, number, number];

/* A shadow-casting mesh; `scale` is uniform when a number. */
export function mk(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position?: Triple | null,
  scale?: Triple | number | null,
  rotation?: Triple | null,
) {
  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* A cylinder of radius `r` from one point to another. */
export function rod(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  material: THREE.Material,
) {
  const direction = new V3().subVectors(b, a);
  const mesh = mk(gCyl(), material, null, [r, direction.length(), r]);
  mesh.position.copy(a).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  return mesh;
}

/* A decor's `variant` is a colour, a pair of colours or a bird's plumage,
   depending on the kind. Each model asks for the shape it draws. */
export function colourOf(variant: Variant | undefined, fallback: string) {
  return typeof variant === "string" ? variant : fallback;
}

export function pairOf(
  variant: Variant | undefined,
  fallback: readonly [string, string],
) {
  return Array.isArray(variant) ? (variant as readonly string[]) : fallback;
}

export function birdOf(variant: Variant | undefined): Bird {
  return variant && typeof variant === "object" && "body" in variant
    ? variant
    : BIRDS[0]!;
}
