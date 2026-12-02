// ---- shared character state and body-part meshes -----------------------------------------------

const charMat: THREE.Material = worldMat({ rough: 0.78 }); // villagers: sliced away with the surface
const charMatFree: THREE.Material = worldMat({ rough: 0.78, layer: 0 }); // the party and the folk who live underground
let PART_MAT: THREE.Material = charMat;
const CHARS: ActorEntity[] = [];
const ANIMALS: ActorAnimal[] = [];

// Draws `fn` into its own batch and hangs the mesh under `parent` in a group at (x, y, z).
// Occlusion shading is off while drawing, so a part does not darken itself.
function partMesh(fn: () => void, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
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
function cone(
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
