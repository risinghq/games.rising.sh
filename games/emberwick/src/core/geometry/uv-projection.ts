// Texture coordinates for emitted vertices. Each projection reads a vertex position and its
// unit normal and writes into `out`, so the vertex loop allocates nothing.
import type * as THREE from "three";

export interface UvPoint {
  u: number;
  v: number;
}

// Picks the two axes of the plane the normal faces most directly: ground, side or front.
function projectAlongDominantAxis(
  x: number,
  y: number,
  z: number,
  normal: THREE.Vector3,
  out: UvPoint,
): void {
  const absX = Math.abs(normal.x);
  const absY = Math.abs(normal.y);
  const absZ = Math.abs(normal.z);
  if (absY >= absX && absY >= absZ) {
    out.u = x;
    out.v = z;
  } else if (absX >= absZ) {
    out.u = z;
    out.v = y;
  } else {
    out.u = x;
    out.v = y;
  }
}

// UV_MODE.SOURCE and UV_MODE.NORMALIZED. The position is measured from the source's minimum
// corner. NORMALIZED divides by the source size so the texture spans the shape once.
export function sourceSpaceUv(
  position: THREE.Vector3,
  normal: THREE.Vector3,
  minimum: readonly [number, number, number],
  size: { width: number; height: number; depth: number },
  normalized: boolean,
  out: UvPoint,
): void {
  const x = position.x - minimum[0];
  const y = position.y - minimum[1];
  const z = position.z - minimum[2];
  if (normalized) {
    projectAlongDominantAxis(
      x / size.width,
      y / size.height,
      z / size.depth,
      normal,
      out,
    );
  } else {
    projectAlongDominantAxis(x, y, z, normal, out);
  }
}

// UV_MODE.PROJECTED, on the locally transformed vertex.
export function projectedUv(
  position: THREE.Vector3,
  normal: THREE.Vector3,
  out: UvPoint,
): void {
  projectAlongDominantAxis(position.x, position.y, position.z, normal, out);
}

// A normal this close to vertical has no usable horizontal tangent.
const SLOPE_MIN_TANGENT_LENGTH = 0.2;

// UV_MODE.SLOPE unrolls the vertex along the horizontal tangent of its normal, so a slope gets
// one continuous texture. Near-vertical normals fall back to the ground plane.
export function slopeUv(
  position: THREE.Vector3,
  normal: THREE.Vector3,
  out: UvPoint,
): void {
  const tangentX = normal.z;
  const tangentZ = -normal.x;
  const tangentLength = Math.hypot(tangentX, tangentZ);
  if (tangentLength < SLOPE_MIN_TANGENT_LENGTH) {
    out.u = position.x;
    out.v = position.z;
    return;
  }
  const alongX = tangentX / tangentLength;
  const alongZ = tangentZ / tangentLength;
  const downhillX = normal.y * alongZ;
  const downhillY = normal.z * alongX - normal.x * alongZ;
  const downhillZ = -normal.y * alongX;
  out.u = position.x * alongX + position.z * alongZ;
  out.v = -(
    position.x * downhillX +
    position.y * downhillY +
    position.z * downhillZ
  );
}
