// Merging many parts into few meshes: the draw-call budget is the phone budget (<= 150).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { VC_MAT } from "./materials.js";
import { UNIT } from "./shapes.js";
import { disposeOwnGeos } from "./dispose.js";

// Bake a geometry into a merge-ready, non-indexed copy (position, normal, uv and optionally colour).
export function prepGeo(
  geo: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  color?: THREE.Color | null,
) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(matrix);
  const keepColor = !color && g.hasAttribute("color");
  for (const k of Object.keys(g.attributes))
    if (
      !["position", "normal", "uv"].includes(k) &&
      !(k === "color" && keepColor)
    )
      g.deleteAttribute(k);
  const n = g.getAttribute("position").count;
  if (!g.hasAttribute("uv"))
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.hasAttribute("normal")) g.computeVertexNormals();
  if (color) {
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = color.r;
      a[i * 3 + 1] = color.g;
      a[i * 3 + 2] = color.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  }
  g.clearGroups();
  return g;
}

// Which merged mesh a part belongs to: a vertex-colour bucket, or its own special material.
interface Bucket {
  mat: THREE.Material;
  geos: THREE.BufferGeometry[];
  cast: boolean;
}
function bucketOf(mesh: THREE.Mesh) {
  const m = mesh.material;
  if (!(m instanceof THREE.MeshStandardMaterial))
    throw new Error("kit: a merged mesh needs a single standard material");
  const vc: unknown = m.userData.vc;
  if (vc === "flat" || vc === "smooth")
    return { key: VC_MAT[vc], mat: VC_MAT[vc], color: m.color };
  return { key: m, mat: m, color: null };
}
function collect(
  buckets: Map<THREE.Material, Bucket>,
  mesh: THREE.Mesh,
  matrix: THREE.Matrix4,
) {
  const b = bucketOf(mesh);
  const e: Bucket = buckets.get(b.key) ?? { mat: b.mat, geos: [], cast: false };
  e.geos.push(prepGeo(mesh.geometry, matrix, b.color));
  e.cast ||= mesh.castShadow;
  buckets.set(b.key, e);
}
function emit<T extends THREE.Object3D>(
  buckets: Map<THREE.Material, Bucket>,
  into: T,
): T {
  for (const { mat, geos, cast } of buckets.values()) {
    const merged = mergeGeometries(geos);
    if (!merged)
      throw new Error("kit: geometries to merge have mismatched attributes");
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    into.add(m);
  }
  return into;
}

// Merge every static mesh under root into as few meshes as possible (world space).
export function mergeStatic(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, Bucket>();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh))
      collect(buckets, o, o.matrixWorld);
  });
  disposeOwnGeos(root);
  return emit(buckets, new THREE.Group());
}
// Merge the mesh children of a pivot group, in its local space (deep: also nested groups).
export function mergeLocal<T extends THREE.Object3D>(
  group: T,
  deep = false,
): T {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(),
    buckets = new Map<THREE.Material, Bucket>(),
    dead: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    for (const c of [...o.children]) {
      if (
        c instanceof THREE.Mesh &&
        !(c instanceof THREE.InstancedMesh) &&
        !c.userData.keep
      ) {
        collect(
          buckets,
          c,
          new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld),
        );
        dead.push(c);
      } else if (deep && !(c instanceof THREE.Mesh) && !c.userData.keep) {
        visit(c);
        dead.push(c);
      }
    }
  };
  visit(group);
  for (const d of dead) {
    d.parent?.remove(d);
    if (
      d instanceof THREE.Mesh &&
      !UNIT.has(d.geometry) &&
      !d.geometry.userData.shared
    )
      d.geometry.dispose();
  }
  return emit(buckets, group);
}
