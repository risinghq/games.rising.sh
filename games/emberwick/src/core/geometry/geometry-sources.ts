// Reusable vertex sources: flat triangle lists with positions, normals and bounds, cached by key
// so a shape built many times is built once.
import type * as THREE from "three";
import type { CoreVec3 } from "../shared.js";
import { V3, hash2 } from "../shared.js";

export interface CoreGeoSrc {
  pos: ArrayLike<number>;
  nor: ArrayLike<number>;
  n: number;
  min: CoreVec3;
  max: CoreVec3;
}

const sourceCache = new Map<string, CoreGeoSrc>();

export function boxSrc(
  width: number,
  height: number,
  depth: number,
): CoreGeoSrc {
  const key = `b${width.toFixed(3)},${height.toFixed(3)},${depth.toFixed(3)}`;
  const cached = sourceCache.get(key);
  if (cached) return cached;

  const x0 = -width / 2;
  const x1 = width / 2;
  const y0 = 0;
  const y1 = height;
  const z0 = -depth / 2;
  const z1 = depth / 2;

  const positions: number[] = [];
  const normals: number[] = [];
  const addFace = (
    a: CoreVec3,
    b: CoreVec3,
    c: CoreVec3,
    d: CoreVec3,
    normal: CoreVec3,
  ) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) normals.push(...normal);
  };
  addFace([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  addFace([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  addFace([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  addFace([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  addFace([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  addFace([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);

  const source: CoreGeoSrc = {
    pos: new Float32Array(positions),
    nor: new Float32Array(normals),
    n: positions.length / 3,
    min: [x0, y0, z0],
    max: [x1, y1, z1],
  };
  sourceCache.set(key, source);
  return source;
}

// Reads the arrays of a non-indexed geometry that already has normals.
export function geoArrays(geometry: THREE.BufferGeometry): CoreGeoSrc {
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) throw new Error("computeBoundingBox() left no bounding box");
  const positions = geometry.getAttribute("position");
  return {
    pos: positions.array,
    nor: geometry.getAttribute("normal").array,
    n: positions.count,
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
  };
}

// `flat` recomputes normals per face. Pass false to keep the normals the geometry came with.
export function geoSrc(
  key: string,
  makeGeometry: () => THREE.BufferGeometry,
  flat = true,
): CoreGeoSrc {
  const cached = sourceCache.get(key);
  if (cached) return cached;

  let geometry = makeGeometry();
  if (geometry.index) geometry = geometry.toNonIndexed();
  if (flat) geometry.computeVertexNormals();

  const source = geoArrays(geometry);
  sourceCache.set(key, source);
  return source;
}

// Pseudo-random value in [0, 1) that depends only on the position, so a shape jitters the same
// way every run.
function hash3f(x: number, y: number, z: number): number {
  return hash2(Math.round(x * 997) + Math.round(z * 131), Math.round(y * 619));
}

// Pushes each vertex along its direction from the origin by up to `amount`. Normals and bounds
// stay as they were.
export function jitterGeo(
  geometry: THREE.BufferGeometry,
  amount: number,
): void {
  const positions = geometry.getAttribute("position");
  const vertex = new V3();
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    const distanceFromOrigin = vertex.length() || 1;
    const jitter = (hash3f(vertex.x, vertex.y, vertex.z) - 0.5) * 2 * amount;
    vertex.multiplyScalar(1 + jitter / distanceFromOrigin);
    positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
}
