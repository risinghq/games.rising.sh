// Bakes a vertex source into a batch: applies the local and world transforms, then writes
// position, normal, colour, UV, detail and underground attributes for every vertex.
import * as THREE from "three";
import { V3, clamp, col } from "../shared.js";
import type { Batch } from "./batches.js";
import { Chunked } from "./batches.js";
import type { CoreEmitRecord, CoreEmitTarget } from "./builder.js";
import { B } from "./builder.js";
import type { UvPoint } from "./uv-projection.js";
import { projectedUv, slopeUv, sourceSpaceUv } from "./uv-projection.js";
import type { CorePlaceOpts } from "./placement.js";
import type { CoreGeoSrc } from "./geometry-sources.js";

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

// Per-call appearance, read once from the options and the builder's defaults.
interface EmitStyle {
  materialColor: THREE.Color;
  pattern: number;
  ambientOcclusion: number;
  sway: number;
  swayWithHeight: number;
  occlusion: number;
  emission: number;
  uvMode: CoreUvMode;
  uvScale: number;
  uvOffsetX: number;
  uvOffsetY: number;
}

function resolveEmitStyle(
  color: THREE.ColorRepresentation,
  pattern: number,
  options: CoreEmitOpts,
): EmitStyle {
  return {
    materialColor: col(color),
    pattern,
    ambientOcclusion: options.ao || 0,
    sway: options.sway ?? B.sway,
    swayWithHeight: options.swayH || 0,
    occlusion: options.occ ?? B.occ,
    emission: options.em ?? B.em,
    uvMode: options.uv || UV_MODE.PROJECTED,
    uvScale: options.uvs || 1,
    uvOffsetX: options.uo || 0,
    uvOffsetY: options.vo || 0,
  };
}

interface SourceSize {
  width: number;
  height: number;
  depth: number;
}

function sourceSize(source: CoreGeoSrc): SourceSize {
  return {
    width: Math.max(MIN_EXTENT, source.max[0] - source.min[0]),
    height: Math.max(MIN_EXTENT, source.max[1] - source.min[1]),
    depth: Math.max(MIN_EXTENT, source.max[2] - source.min[2]),
  };
}

// Turns scratch.position and scratch.normal from source space into world space and sets
// scratch.uv from the mode's projection. Source-space modes project before the local
// transform; the other modes project after it.
function transformVertex(
  source: CoreGeoSrc,
  size: SourceSize,
  localTransform: THREE.Matrix4 | null,
  uvMode: CoreUvMode,
): void {
  const { position, normal, uv, localNormalMatrix, worldNormalMatrix } =
    scratch;
  uv.u = 0;
  uv.v = 0;

  if (uvMode === UV_MODE.SOURCE || uvMode === UV_MODE.NORMALIZED) {
    sourceSpaceUv(
      position,
      normal,
      source.min,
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

  position.applyMatrix4(B.m);
  normal.applyMatrix3(worldNormalMatrix).normalize();
}

// Appends the transformed vertex in scratch to the batch's attribute arrays.
function pushVertex(
  batch: Batch,
  style: EmitStyle,
  relativeHeight: number,
): void {
  const { position, normal, uv } = scratch;
  const { materialColor, ambientOcclusion, uvScale } = style;
  const shade = ambientOcclusion
    ? 1 - ambientOcclusion + ambientOcclusion * relativeHeight
    : 1;
  const vertexSway = style.swayWithHeight
    ? style.sway * clamp(relativeHeight, 0, 1)
    : style.sway;

  batch.P.push(position.x, position.y, position.z);
  batch.N.push(normal.x, normal.y, normal.z);
  batch.C.push(
    materialColor.r * shade,
    materialColor.g * shade,
    materialColor.b * shade,
  );
  batch.U.push(
    uv.u * uvScale + style.uvOffsetX,
    uv.v * uvScale + style.uvOffsetY,
  );
  batch.D.push(style.pattern, vertexSway, style.occlusion, style.emission);
  if (batch.UD) {
    const underData = B.ud;
    batch.UD.push(
      underData.fy + underData.ax * position.x + underData.az * position.z,
      underData.nx,
      underData.nz,
      underData.k,
    );
  }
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
  if (EMIT_TRACK) EMIT_TRACK.push([batch, batch.P.length / 3, source.n]);

  const { position, normal, localNormalMatrix, worldNormalMatrix } = scratch;
  worldNormalMatrix.getNormalMatrix(B.m);
  if (localTransform) localNormalMatrix.getNormalMatrix(localTransform);

  const style = resolveEmitStyle(color, pattern, options);
  const size = sourceSize(source);
  const minimumY = source.min[1];

  for (let vertex = 0; vertex < source.n; vertex++) {
    const offset = vertex * 3;
    position.fromArray(source.pos, offset);
    normal.fromArray(source.nor, offset);
    const relativeHeight = (position.y - minimumY) / size.height;
    transformVertex(source, size, localTransform, style.uvMode);
    pushVertex(batch, style, relativeHeight);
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
