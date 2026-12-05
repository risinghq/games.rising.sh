// Geometry batches collect static vertices before they become render meshes.
import * as THREE from "three";

export class Batch {
  declare P: number[];
  declare N: number[];
  declare C: number[];
  declare U: number[];
  declare D: number[];
  declare UD: number[] | null;
  declare mesh?: THREE.Mesh;

  constructor(underground = false) {
    this.P = [];
    this.N = [];
    this.C = [];
    this.U = [];
    this.D = [];
    this.UD = underground ? [] : null;
  }

  get count(): number {
    return this.P.length / 3;
  }

  toGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.P, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(this.N, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.C, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.U, 2));
    geometry.setAttribute("pd", new THREE.Float32BufferAttribute(this.D, 4));
    if (this.UD)
      geometry.setAttribute("ud", new THREE.Float32BufferAttribute(this.UD, 4));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}

// Spatially chunked batches let large static scenery be frustum-culled.
export class Chunked {
  declare size: number;
  declare map: Map<string, Batch>;

  constructor(size = 26) {
    this.size = size;
    this.map = new Map();
  }

  at(x: number, z: number): Batch {
    const key = Math.floor(x / this.size) + "," + Math.floor(z / this.size);
    let batch = this.map.get(key);
    if (!batch) {
      batch = new Batch();
      this.map.set(key, batch);
    }
    return batch;
  }

  build(
    scene: THREE.Object3D,
    material: THREE.Material,
    castShadow = true,
  ): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const batch of this.map.values()) {
      if (!batch.count) continue;
      const mesh = new THREE.Mesh(batch.toGeometry(), material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
      meshes.push(mesh);
      batch.mesh = mesh;
      // The data lives on the GPU after the mesh is built.
      batch.P = [];
      batch.N = [];
      batch.C = [];
      batch.U = [];
      batch.D = [];
      batch.UD = null;
    }
    this.map.clear();
    return meshes;
  }
}

export const OUT: Chunked = new Chunked(26); // outdoor static scenery
