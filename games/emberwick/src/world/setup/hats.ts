// ---- setup: hats lying in the world ---------------------------------------------------------------------------------------------
import * as THREE from "three";
import { terrainH } from "../../core/terrain/height-cache.js";
import { SITES } from "../../regions/region-types-paths.js";
import { UGP } from "../../under/state.js";
import { V } from "../../village/state.js";
import type { StoryXYZ } from "../../story/types-and-helpers.js";
import { N } from "../../story/types-and-helpers.js";
import { HAT_OBJ, hatMesh, storyMat } from "../shared-types-helpers.js";
import { addHat } from "../collectibles.js";

const TOWER_HAT = { across: 0.35, level: 2, lift: 0.8, along: -3.35 },
  CAMP_HAT_OFFSET = { x: 1.5, z: 0.9, lift: 0.02 },
  TOMB_HAT_OFFSET = { x: -0.55, z: 0.15, lift: 1.02 },
  GARDEN_HAT_OFFSET = { x: -9, z: 6, lift: 1.92 };

// The tiny hat on the sleeping troll's head.
const TROLL_HAT = {
  x: 0.08,
  y: 0.86,
  z: -0.02,
  tiltX: -0.3,
  tiltZ: 0.35,
  scale: 0.9,
  color: 0x6a2a5a,
};

export function placeWorldHats(): void {
  const tower = V.tower;
  addHat(
    "thinking",
    tower.localY(
      TOWER_HAT.across,
      tower.levels[TOWER_HAT.level]! + TOWER_HAT.lift,
      TOWER_HAT.along,
    ),
    {
      b: tower,
      f: 2,
      c: 0x2a3a6a,
    },
  );
  const campX = SITES.camp.x + CAMP_HAT_OFFSET.x,
    campZ = SITES.camp.z + CAMP_HAT_OFFSET.z;
  addHat(
    "camping",
    { x: campX, y: terrainH(campX, campZ) + CAMP_HAT_OFFSET.lift, z: campZ },
    { c: 0x4a5a2a },
  );
  const tomb: StoryXYZ = UGP.adaTomb;
  addHat(
    "visiting",
    {
      x: tomb.x + TOMB_HAT_OFFSET.x,
      y: tomb.y + TOMB_HAT_OFFSET.lift,
      z: tomb.z + TOMB_HAT_OFFSET.z,
    },
    { ug: true, c: 0x3a2a3a },
  );
  const gardenX = SITES.sheaf.x + GARDEN_HAT_OFFSET.x,
    gardenZ = SITES.sheaf.z + GARDEN_HAT_OFFSET.z;
  addHat(
    "garden",
    {
      x: gardenX,
      y: terrainH(gardenX, gardenZ) + GARDEN_HAT_OFFSET.lift,
      z: gardenZ,
    },
    { c: 0x5a3a2a },
  );
  addHat("invisible", UGP.hatInvisible, {
    ug: true,
    c: 0x4a5a8a,
    hidden: true,
  });
}

export function placeTrollHat(): void {
  const troll = N("troll");
  if (!troll || !troll.headG) return;
  const mesh = new THREE.Mesh(hatMesh(TROLL_HAT.color), storyMat.free);
  mesh.position.set(TROLL_HAT.x, TROLL_HAT.y, TROLL_HAT.z);
  mesh.rotation.set(TROLL_HAT.tiltX, 0, TROLL_HAT.tiltZ);
  mesh.scale.setScalar(TROLL_HAT.scale);
  troll.headG.add(mesh);
  HAT_OBJ.diplomacy = { mesh, worn: true };
}
