import * as THREE from "three";
import { PI } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import { scene } from "../world/scene.js";
import { player } from "../chars/population/placement.js";
import { COMBAT } from "./enemy-core/state_stats.js";

const DECAL_GEO = new THREE.CircleGeometry(1, 32).rotateX(-PI / 2);

// Marks the ground with a warning circle; updateDecals() (companion-combat.ts) lands the hit.
export function shadowSlam(
  x: number,
  z: number,
  r = 2.2,
  warn = 1.2,
  dmg = 2,
): void {
  const y = groundAt(x, z, player.y + 2).h + 0.05;
  const m = new THREE.Mesh(
    DECAL_GEO,
    new THREE.MeshBasicMaterial({
      color: 0x1a0a2a,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  m.position.set(x, y, z);
  m.renderOrder = 4;
  scene.add(m);
  COMBAT.decals.push({ mesh: m, x, y, z, r, warn, dmg, t: 0 });
}
