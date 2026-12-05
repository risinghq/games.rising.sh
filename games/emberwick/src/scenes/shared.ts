// ============================================================================
//  SCENES — the night, one conversation at a time
// ============================================================================
import * as THREE from "three";
import type { ActorLook } from "../chars/types.js";
import { teleportParty } from "../systems/companions.js";
import { fixPartyY } from "../ui/support.js";
import type { StoryID } from "../story/types-and-helpers.js";
import { N } from "../story/types-and-helpers.js";
import type { StoryMemory, StoryWave } from "../world/shared-types-helpers.js";

export const MEMORIES: Record<string, StoryMemory> = {};
export const HEART_TINT = 0xffd070;
export const STONE_ORDER = [2, 3, 4, 5, 6, 0, 1]; // sunwise from the stone where the sun rises
export const STATE: {
  stoneStep: number;
  stoneFails: number;
  wave: StoryWave | null;
} = { stoneStep: 0, stoneFails: 0, wave: null };
export function heartMesh(s = 1): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.075 * s, 1),
    new THREE.MeshBasicMaterial({ color: 0xffb050 }),
  );
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.11 * s, 1),
    new THREE.MeshBasicMaterial({
      color: 0xff6a20,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  g.add(core);
  g.add(shell);
  return g;
}
export const echoLook = (id: StoryID): ActorLook | undefined =>
  N(id)?.rig?.look;
export function partyNear(x: number, z: number, fc: number): void {
  teleportParty(x, z, fc);
  fixPartyY();
}
