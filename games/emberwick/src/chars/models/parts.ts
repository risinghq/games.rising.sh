// ---- shared character state and body-part meshes -----------------------------------------------
import * as THREE from "three";
import { worldMat } from "../../core/materials/world_material.js";
import { Batch } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { cyl } from "../../core/geometry/primitives.js";
import { withLocal } from "../../core/geometry/building_state.js";
import type { ActorAnimal, ActorEntity } from "../types.js";

const charMat: THREE.Material = worldMat({ rough: 0.78 }); // villagers: sliced away with the surface
export const charMatFree: THREE.Material = worldMat({ rough: 0.78, layer: 0 }); // the party and the folk who live underground
export let PART_MAT: THREE.Material = charMat;
export const CHARS: ActorEntity[] = [];
export const ANIMALS: ActorAnimal[] = [];

// Draws `fn` into its own batch and hangs the mesh under `parent` in a group at (x, y, z).
// Occlusion shading is off while drawing, so a part does not darken itself.
export function partMesh(
  fn: () => void,
  parent: THREE.Object3D,
  x = 0,
  y = 0,
  z = 0,
): THREE.Group {
  const batch = new Batch();
  withLocal(() => {
    B.to(batch);
    B.occ = 0;
    fn();
    B.occ = 1;
  });
  const group = new THREE.Group();
  group.position.set(x, y, z);
  if (batch.count) {
    const mesh = new THREE.Mesh(batch.toGeometry(), PART_MAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

// A cylinder that narrows to a point.
export function cone(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  segments: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: Record<string, unknown> = {},
): void {
  cyl(x, y, z, 0, radius, height, segments, color, pattern, options);
}

export function setPART_MAT(value: typeof PART_MAT): void {
  PART_MAT = value;
}
