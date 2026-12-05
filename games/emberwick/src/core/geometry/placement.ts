import type * as THREE from "three";
import { scratch } from "./emission.js";

export interface CorePlaceOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

// The local transform of one primitive: translation, YXZ rotation and scale. Returns null when
// the options ask for none, so emit() skips the matrix work. A missing or zero scale counts as
// no scale. The returned matrix is shared scratch and is valid until the next call.
export function placeL(
  x: number,
  y: number,
  z: number,
  options: CorePlaceOpts,
): THREE.Matrix4 | null {
  const { rx = 0, ry = 0, rz = 0 } = options;
  const isRotated = rx || ry || rz;
  const isScaled = options.sx || options.sy || options.sz;
  const isMoved = x !== 0 || y !== 0 || z !== 0;
  if (!isRotated && !isScaled && !isMoved) return null;

  const { rotation, quaternion, translation, scale, localMatrix } = scratch;
  rotation.set(rx, ry, rz, "YXZ");
  quaternion.setFromEuler(rotation);
  translation.set(x, y, z);
  scale.set(options.sx || 1, options.sy || 1, options.sz || 1);
  return localMatrix.compose(translation, quaternion, scale);
}
