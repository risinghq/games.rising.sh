// ============================================================================
//  Procedural surface shader — one MeshStandardMaterial program for the world.
//  Per-vertex attribute pd = (pattern id, wind sway, occluder flag, emissive)
// ============================================================================
import * as THREE from "three";
import { V3 } from "../shared.js";

export const PAT = {
  NONE: 0,
  NOISE: 1,
  PLANK: 2,
  STONE: 3,
  COBBLE: 4,
  TILE: 5,
  SLATE: 6,
  THATCH: 7,
  GROUND: 8,
  BRICK: 9,
  BARK: 10,
  LEAF: 11,
  RUG: 12,
  BOOKS: 13,
  STAINED: 14,
  METAL: 15,
  STRAW: 16,
  LEAD: 17,
  STRIPE: 18,
  PLASTER: 19,
  ROCK: 20,
};

// shared uniforms (every world material points at the same objects)
export const SU = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uNight: { value: 0 },
  uOccC: { value: new THREE.Vector2(-9999, -9999) },
  uOccR: { value: 120 },
  uOccP: { value: new V3() },
  uOccDir: { value: new THREE.Vector2(0, 1) },
  uOccOn: { value: 1 },
  // layers: the surface world can be sliced away from the top (uSurfY) when the party goes
  // underground; underground geometry is sliced above the player (uUgTop) and its walls on the
  // camera side are cut down low (uCutK) so tunnels read like a cutaway map
  uSurfY: { value: 1e5 },
  uUgTop: { value: 1e5 },
  uCutK: { value: 0 },
  uCamDir: { value: new THREE.Vector2(-0.7, -0.7) },
  uNearCut: { value: 0.42 },
  uFullCut: { value: 5.0 },
  uSectCol: { value: new THREE.Color(0x3a3128) },
  // the Reveal spell: (x, z, radius, strength). Pattern ids 100+ are hidden until revealed,
  // 200+ are illusions that vanish while revealed
  uRev: { value: new THREE.Vector4(0, 0, 0, 0) },
};
