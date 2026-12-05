// Bakes a vertex source into a batch: applies the local and world transforms, then writes
// position, normal, colour, UV, detail and underground attributes for every vertex.
import * as THREE from "three";
import { V3, clamp, col } from "../shared.js";
import type { Batch } from "./batches.js";
import { Chunked } from "./batches.js";
import type { CoreEmitRecord, CoreEmitTarget } from "./builder.js";
import { B } from "./builder.js";
import type { UvPoint } from "./uv_projection.js";
import { projectedUv, slopeUv, sourceSpaceUv } from "./uv_projection.js";
import type { CorePlaceOpts } from "./placement.js";
import type { CoreGeoSrc } from "./geometry_sources.js";

const UV_MODE = {
  // Projects the locally transformed vertex along its dominant normal axis.
  PROJECTED: 0,
  // Projects the untransformed vertex, measured from the source's minimum corner.
  SOURCE: 1,
  // Like SOURCE, divided by the source size so the texture spans the shape once.
  NORMALIZED: 2,
  // Unrolls along the normal's horizontal tangent so slopes get one continuous texture.
  SLOPE: 3,
} as const;

type CoreUvMode = (typeof UV_MODE)[keyof typeof UV_MODE];

export interface CoreEmitOpts extends CorePlaceOpts {
  to?: CoreEmitTarget | null;
  // Ambient occlusion: darkens the bottom of the shape by this much.
  ao?: number;
  sway?: number;
  // Non-zero scales the sway by each vertex's relative height, so the base stays still.
  swayH?: number;
  occ?: number;
  em?: number;
  uv?: CoreUvMode;
  // Zero counts as one.
  uvs?: number;
  uo?: number;
  vo?: number;
}

// Smallest source extent used as a divisor.
const MIN_EXTENT = 1e-6;

// Records of the emissions made inside the running recordEmits call; null outside one.
let EMIT_TRACK: CoreEmitRecord[] | null = null;

// Working storage shared by all geometry calls. Nothing here may be held across calls.
export const scratch = {
  position: new V3(),
  normal: new V3(),
  translation: new V3(),
  scale: new V3(),
  rotation: new THREE.Euler(),
  quaternion: new THREE.Quaternion(),
  localMatrix: new THREE.Matrix4(),
  localNormalMatrix: new THREE.Matrix3(),
  worldNormalMatrix: new THREE.Matrix3(),
  uv: { u: 0, v: 0 } as UvPoint,
};

// Chunked targets are chosen by where the source's footprint center lands in the world.
function pickTargetBatch(
  destination: CoreEmitTarget,
  source: CoreGeoSrc,
  localTransform: THREE.Matrix4 | null,
): Batch {
  if (!(destination instanceof Chunked)) return destination;

  const center = scratch.translation;
  center.set(
    (source.min[0] + source.max[0]) / 2,
    0,
    (source.min[2] + source.max[2]) / 2,
  );
  if (localTransform) center.applyMatrix4(localTransform);
  center.applyMatrix4(B.m);
  return destination.at(center.x, center.z);
}

export function emit(
  source: CoreGeoSrc,
  localTransform: THREE.Matrix4 | null,
  color: THREE.ColorRepresentation,
  pattern: number,
  options: CoreEmitOpts,
): void {
  const destination = options.to || B.tgt;
  if (!destination)
    throw new Error("emit() has no target: call B.to() or pass o.to");

  const batch = pickTargetBatch(destination, source, localTransform);
  const {
    P: positions,
    N: normals,
    C: colors,
    U: uvs,
    D: detail,
    UD: underground,
  } = batch;
  if (EMIT_TRACK) EMIT_TRACK.push([batch, positions.length / 3, source.n]);

  const { position, normal, uv, localNormalMatrix, worldNormalMatrix } =
    scratch;
  const worldMatrix = B.m;
  const underData = B.ud;
  worldNormalMatrix.getNormalMatrix(worldMatrix);
  if (localTransform) localNormalMatrix.getNormalMatrix(localTransform);

  const materialColor = col(color);
  const ambientOcclusion = options.ao || 0;
  const sway = options.sway ?? B.sway;
  const swayWithHeight = options.swayH || 0;
  const occlusion = options.occ ?? B.occ;
  const emission = options.em ?? B.em;
  const uvMode = options.uv || UV_MODE.PROJECTED;
  const uvScale = options.uvs || 1;
  const uvOffsetX = options.uo || 0;
  const uvOffsetY = options.vo || 0;

  const minimum = source.min;
  const maximum = source.max;
  const size = {
    width: Math.max(MIN_EXTENT, maximum[0] - minimum[0]),
    height: Math.max(MIN_EXTENT, maximum[1] - minimum[1]),
    depth: Math.max(MIN_EXTENT, maximum[2] - minimum[2]),
  };
  const usesSourceSpaceUv =
    uvMode === UV_MODE.SOURCE || uvMode === UV_MODE.NORMALIZED;

  for (let vertex = 0; vertex < source.n; vertex++) {
    const offset = vertex * 3;
    position.set(
      source.pos[offset],
      source.pos[offset + 1],
      source.pos[offset + 2],
    );
    normal.set(
      source.nor[offset],
      source.nor[offset + 1],
      source.nor[offset + 2],
    );
    const relativeHeight = (position.y - minimum[1]) / size.height;
    uv.u = 0;
    uv.v = 0;

    if (usesSourceSpaceUv) {
      sourceSpaceUv(
        position,
        normal,
        minimum,
        size,
        uvMode === UV_MODE.NORMALIZED,
        uv,
      );
    }
    if (localTransform) {
      position.applyMatrix4(localTransform);
      normal.applyMatrix3(localNormalMatrix).normalize();
    }
    if (uvMode === UV_MODE.PROJECTED) projectedUv(position, normal, uv);
    else if (uvMode === UV_MODE.SLOPE) slopeUv(position, normal, uv);

    position.applyMatrix4(worldMatrix);
    normal.applyMatrix3(worldNormalMatrix).normalize();

    const shade = ambientOcclusion
      ? 1 - ambientOcclusion + ambientOcclusion * relativeHeight
      : 1;
    const vertexSway = swayWithHeight
      ? sway * clamp(relativeHeight, 0, 1)
      : sway;

    positions.push(position.x, position.y, position.z);
    normals.push(normal.x, normal.y, normal.z);
    colors.push(
      materialColor.r * shade,
      materialColor.g * shade,
      materialColor.b * shade,
    );
    uvs.push(uv.u * uvScale + uvOffsetX, uv.v * uvScale + uvOffsetY);
    detail.push(pattern, vertexSway, occlusion, emission);
    if (underground) {
      underground.push(
        underData.fy + underData.ax * position.x + underData.az * position.z,
        underData.nx,
        underData.nz,
        underData.k,
      );
    }
  }
}

// Runs fn and returns where its triangles went. Restores any outer recording afterwards.
export function recordEmits(fn: () => void): CoreEmitRecord[] {
  const outer = EMIT_TRACK;
  const records: CoreEmitRecord[] = [];
  EMIT_TRACK = records;
  try {
    fn();
  } finally {
    EMIT_TRACK = outer;
  }
  return records;
}
