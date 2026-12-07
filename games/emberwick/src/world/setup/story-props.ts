// ---- setup: the meshes the story moves later --------------------------------------------------------------------------------------
import * as THREE from "three";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { Batch } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import type { CoreBoxCollider } from "../../core/physics.js";
import { addColW } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { withLocal } from "../../core/geometry/building-state.js";
import { scene } from "../scene.js";
import { SITES } from "../../regions/region-types-paths.js";
import { makeAnimal } from "../../chars/animals.js";
import type { GloamMaterial } from "../../combat/enemy-core/gloam-material.js";
import { gloamMaterial } from "../../combat/enemy-core/gloam-material.js";
import type { StoryAnimal, StoryXYZ } from "../../story/types-and-helpers.js";
import { STORY, storyMat } from "../shared-types-helpers.js";
import { toadGeo } from "../collectibles.js";

const SLAB = {
    x: 0.65,
    size: [0.4, 2.85, 2.7] as const,
    y: -0.3,
    rune: { count: 3, x: 0.21, y: 0.6, step: 0.6, width: 1.6, narrowing: 0.3 },
  },
  SLAB_PASSAGE = { x: -1.2, w: 2.1, d: 1.45, below: 0.5, above: 6 };

const COCOON = { radius: 0.95, height: 1.2, lift: 0.75, fade: 0.92, detail: 3 };

const CAT_ISLE_OFFSET = { x: -0.3, z: 0.2, facing: 2.2 },
  TOAD_ISLE_OFFSET = { x: -0.6, z: 0.2, lift: 0.02, facing: 2.4 };

// The barrow's sealing slab. While it is shut it also fills the passage cut into the mound behind it,
// so nobody can climb down off the barrow into the doorway and get stuck there.
export function buildBarrowSlab(): void {
  const door: StoryXYZ = SITES.barrowDoor,
    batch = new Batch();
  withLocal(() => {
    B.to(batch);
    B.occ = 1;
    box(
      0,
      SLAB.y,
      0,
      SLAB.size[0],
      SLAB.size[1],
      SLAB.size[2],
      0x8e8c82,
      PAT.STONE,
    );
    const rune = SLAB.rune;
    for (let i = 0; i < rune.count; i++) {
      box(
        rune.x,
        rune.y + i * rune.step,
        0,
        0.02,
        0.06,
        rune.width - i * rune.narrowing,
        0xd8d0b0,
        0,
        { em: -0.6, occ: 0 },
      );
    }
  });
  const mesh = new THREE.Mesh(batch.toGeometry(), storyMat.surf);
  mesh.position.set(door.x + SLAB.x, door.y, door.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const col: CoreBoxCollider = addColW(
    door.x + SLAB_PASSAGE.x,
    door.z,
    SLAB_PASSAGE.w,
    SLAB_PASSAGE.d,
    1,
    0,
    door.y - SLAB_PASSAGE.below,
    door.y + SLAB_PASSAGE.above,
    "slab",
  );
  STORY.slab = { mesh, col, y0: door.y, t: null };
}

// The cocoon of gloam round Orrin.
export function buildOrrinCocoon(): void {
  const site: StoryXYZ = SITES.cocoon;
  const mesh: THREE.Mesh<THREE.BufferGeometry, GloamMaterial> = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, COCOON.detail),
    gloamMaterial(0x07040c, 0x5a3a9a),
  );
  mesh.scale.set(COCOON.radius, COCOON.height, COCOON.radius);
  mesh.position.set(site.x, site.y + COCOON.lift, site.z);
  mesh.material.uniforms.uFade.value = COCOON.fade;
  scene.add(mesh);
  STORY.cocoon = mesh;
}

// The cat sleeps on the mere's island.
export function placeIsleCat(): void {
  const cat: StoryAnimal = makeAnimal("cat");
  cat.x = SITES.catIsle.x + CAT_ISLE_OFFSET.x;
  cat.z = SITES.catIsle.z + CAT_ISLE_OFFSET.z;
  cat.y = terrainH(cat.x, cat.z);
  cat.ry = CAT_ISLE_OFFSET.facing;
  cat.sleep = true;
  STORY.cat = cat;
}

// The toad sits on his island.
export function placeIsleToad(): void {
  const batch = new Batch();
  withLocal(() => {
    B.to(batch);
    B.occ = 0;
    toadGeo();
  });
  const mesh: THREE.Mesh = new THREE.Mesh(batch.toGeometry(), storyMat.surf);
  const x = SITES.toadIsle.x + TOAD_ISLE_OFFSET.x,
    z = SITES.toadIsle.z + TOAD_ISLE_OFFSET.z;
  mesh.position.set(x, terrainH(x, z) + TOAD_ISLE_OFFSET.lift, z);
  mesh.rotation.y = TOAD_ISLE_OFFSET.facing;
  mesh.castShadow = true;
  scene.add(mesh);
  STORY.toad = mesh;
}
