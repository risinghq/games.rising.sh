// Bake every part under root into one vertex-coloured SkinnedMesh; each vertex follows its nearest
// ancestor bone. Parts flagged userData.keep (special materials) stay as they are.
import * as THREE from "three";
import {
  VC,
  prepGeo,
  mergeGeometries,
  ICO0,
  ICO1,
  CYL,
  CYL8,
  CONE,
  BOX,
} from "../kit.js";

const SHARED_GEOS: THREE.BufferGeometry[] = [ICO0, ICO1, CYL, CYL8, CONE, BOX];

export function merged(geos: THREE.BufferGeometry[]) {
  const geo = mergeGeometries(geos);
  if (!geo) throw new Error("mergeGeometries: the parts do not share a layout");
  return geo;
}
export function pair<T>(list: T[]): [T, T] {
  const [a, b] = list;
  if (a === undefined || b === undefined)
    throw new Error("a rig needs two of these");
  return [a, b];
}
export function four<T>(list: T[]): [T, T, T, T] {
  const [a, b, c, d] = list;
  if (a === undefined || b === undefined || c === undefined || d === undefined)
    throw new Error("a rig needs four of these");
  return [a, b, c, d];
}

export function skinRig(root: THREE.Group, bones: THREE.Bone[]) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(),
    index = new Map<THREE.Object3D, number>(),
    m4 = new THREE.Matrix4();
  bones.forEach((b, i) => index.set(b, i));
  const geos: THREE.BufferGeometry[] = [],
    dead: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (
      !(o instanceof THREE.Mesh) ||
      o instanceof THREE.SkinnedMesh ||
      o.userData.keep
    )
      return;
    let b = o.parent;
    while (b && !index.has(b)) b = b.parent;
    const bi = (b ? index.get(b) : undefined) ?? 0,
      mat = o.material;
    if (!(mat instanceof THREE.MeshStandardMaterial))
      throw new Error("skinRig: a part has a non-standard material");
    const g = prepGeo(
      o.geometry,
      m4.multiplyMatrices(inv, o.matrixWorld),
      mat.userData.vc ? mat.color : new THREE.Color(0xffffff),
    );
    const n = g.getAttribute("position").count,
      si = new Uint16Array(n * 4),
      sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = bi;
      sw[i * 4] = 1;
    }
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    geos.push(g);
    dead.push(o);
  });
  for (const d of dead) {
    d.parent?.remove(d);
    if (!SHARED_GEOS.includes(d.geometry)) d.geometry.dispose();
  }
  const mesh = new THREE.SkinnedMesh(merged(geos), VC);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius *= 1.6;
  return mesh;
}
