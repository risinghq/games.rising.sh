interface CoreGeoSrc {
  pos: ArrayLike<number>;
  nor: ArrayLike<number>;
  n: number;
  min: number[];
  max: number[];
}

type CoreUvMode = 0 | 1 | 2 | 3;

interface CorePlaceOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

interface CoreEmitOpts extends CorePlaceOpts {
  to?: CoreEmitTarget | null;
  ao?: number;
  sway?: number;
  swayH?: number;
  occ?: number;
  em?: number;
  uv?: CoreUvMode;
  uvs?: number;
  uo?: number;
  vo?: number;
}

const srcCache = new Map<string, CoreGeoSrc>();
let EMIT_TRACK: CoreEmitRecord[] | null = null;
const _A = new V3();
const _Nn = new V3();
const _NM = new THREE.Matrix3();
const _LNM = new THREE.Matrix3();
const _L = new THREE.Matrix4();
const _tE = new THREE.Euler();
const _tQ = new THREE.Quaternion();
const _tV = new V3();
const _tS = new V3();
const _uv = [0, 0];

function pickTargetBatch(
  destination: CoreEmitTarget,
  source: CoreGeoSrc,
  localTransform: THREE.Matrix4 | null,
): Batch {
  if (!(destination instanceof Chunked)) return destination;
  // Chunked targets are chosen by where the source's footprint center lands in the world.
  _tV.set((source.min[0] + source.max[0]) / 2, 0, (source.min[2] + source.max[2]) / 2);
  if (localTransform) _tV.applyMatrix4(localTransform);
  _tV.applyMatrix4(B.m);
  return destination.at(_tV.x, _tV.z);
}

// Modes 1 and 2 project the untransformed vertex (_A) along its dominant normal axis (_Nn).
// Mode 2 divides by the source size so the texture spans the shape once.
function sourceSpaceUv(
  uvMode: CoreUvMode,
  minimum: number[],
  width: number,
  height: number,
  depth: number,
): void {
  const normalizes = uvMode === 2;
  const relativeX = _A.x - minimum[0];
  const relativeY = _A.y - minimum[1];
  const relativeZ = _A.z - minimum[2];
  const absNormalX = Math.abs(_Nn.x);
  const absNormalY = Math.abs(_Nn.y);
  const absNormalZ = Math.abs(_Nn.z);
  if (absNormalY >= absNormalX && absNormalY >= absNormalZ) {
    _uv[0] = normalizes ? relativeX / width : relativeX;
    _uv[1] = normalizes ? relativeZ / depth : relativeZ;
  } else if (absNormalX >= absNormalZ) {
    _uv[0] = normalizes ? relativeZ / depth : relativeZ;
    _uv[1] = normalizes ? relativeY / height : relativeY;
  } else {
    _uv[0] = normalizes ? relativeX / width : relativeX;
    _uv[1] = normalizes ? relativeY / height : relativeY;
  }
}

// Mode 0 projects the locally transformed vertex (_A) along its dominant normal axis (_Nn).
function projectedUv(): void {
  const absNormalX = Math.abs(_Nn.x);
  const absNormalY = Math.abs(_Nn.y);
  const absNormalZ = Math.abs(_Nn.z);
  if (absNormalY >= absNormalX && absNormalY >= absNormalZ) {
    _uv[0] = _A.x;
    _uv[1] = _A.z;
  } else if (absNormalX >= absNormalZ) {
    _uv[0] = _A.z;
    _uv[1] = _A.y;
  } else {
    _uv[0] = _A.x;
    _uv[1] = _A.y;
  }
}

// Mode 3 unrolls the vertex along the horizontal tangent of its normal, so slopes get one
// continuous texture. A near-vertical normal has no usable tangent and uses the ground plane.
function slopeUv(): void {
  const tangentX = _Nn.z;
  const tangentZ = -_Nn.x;
  const tangentLength = Math.hypot(tangentX, tangentZ);
  if (tangentLength < 0.2) {
    _uv[0] = _A.x;
    _uv[1] = _A.z;
    return;
  }
  const tangentNormalX = tangentX / tangentLength;
  const tangentNormalZ = tangentZ / tangentLength;
  _uv[0] = _A.x * tangentNormalX + _A.z * tangentNormalZ;
  const sideX = _Nn.y * tangentNormalZ;
  const sideY = _Nn.z * tangentNormalX - _Nn.x * tangentNormalZ;
  const sideZ = -_Nn.y * tangentNormalX;
  _uv[1] = -(_A.x * sideX + _A.y * sideY + _A.z * sideZ);
}

function emit(
  source: CoreGeoSrc,
  localTransform: THREE.Matrix4 | null,
  color: THREE.ColorRepresentation,
  pattern: number,
  options: CoreEmitOpts,
): void {
  const destination = options.to || B.tgt;
  if (!destination) throw new Error("emit() has no target: call B.to() or pass o.to");

  const targetBatch = pickTargetBatch(destination, source, localTransform);

  const positions = targetBatch.P;
  const normals = targetBatch.N;
  const colors = targetBatch.C;
  const uvs = targetBatch.U;
  const detail = targetBatch.D;
  const underground = targetBatch.UD;
  const underData = B.ud;
  if (EMIT_TRACK) EMIT_TRACK.push([targetBatch, positions.length / 3, source.n]);

  const worldMatrix = B.m;
  _NM.getNormalMatrix(worldMatrix);
  if (localTransform) _LNM.getNormalMatrix(localTransform);
  const materialColor = col(color);
  const ambientOcclusion = options.ao || 0;
  const sway = options.sway ?? B.sway;
  const occlusion = options.occ ?? B.occ;
  const emission = options.em ?? B.em;
  const uvMode = options.uv || 0;
  const uvScale = options.uvs || 1;
  const uvOffsetX = options.uo || 0;
  const uvOffsetY = options.vo || 0;
  const minimum = source.min;
  const maximum = source.max;
  const height = Math.max(1e-6, maximum[1] - minimum[1]);
  const width = Math.max(1e-6, maximum[0] - minimum[0]);
  const depth = Math.max(1e-6, maximum[2] - minimum[2]);
  const sourcePositions = source.pos;
  const sourceNormals = source.nor;
  const swayWithHeight = options.swayH || 0;

  for (let vertex = 0; vertex < source.n; vertex++) {
    const offset = vertex * 3;
    const localX = sourcePositions[offset];
    const localY = sourcePositions[offset + 1];
    const localZ = sourcePositions[offset + 2];
    const normalX = sourceNormals[offset];
    const normalY = sourceNormals[offset + 1];
    const normalZ = sourceNormals[offset + 2];
    _uv[0] = 0;
    _uv[1] = 0;

    _A.set(localX, localY, localZ);
    _Nn.set(normalX, normalY, normalZ);
    if (uvMode === 1 || uvMode === 2) sourceSpaceUv(uvMode, minimum, width, height, depth);
    if (localTransform) {
      _A.applyMatrix4(localTransform);
      _Nn.applyMatrix3(_LNM).normalize();
    }

    if (uvMode === 0) projectedUv();
    else if (uvMode === 3) slopeUv();

    _A.applyMatrix4(worldMatrix);
    _Nn.applyMatrix3(_NM).normalize();
    positions.push(_A.x, _A.y, _A.z);
    normals.push(_Nn.x, _Nn.y, _Nn.z);
    const shade = ambientOcclusion
      ? 1 - ambientOcclusion + ambientOcclusion * ((localY - minimum[1]) / height)
      : 1;
    colors.push(materialColor.r * shade, materialColor.g * shade, materialColor.b * shade);
    uvs.push(_uv[0] * uvScale + uvOffsetX, _uv[1] * uvScale + uvOffsetY);
    const vertexSway = swayWithHeight ? sway * clamp((localY - minimum[1]) / height, 0, 1) : sway;
    detail.push(pattern, vertexSway, occlusion, emission);
    if (underground)
      underground.push(
        underData.fy + underData.ax * _A.x + underData.az * _A.z,
        underData.nx,
        underData.nz,
        underData.k,
      );
  }
}

function placeL(x: number, y: number, z: number, options: CorePlaceOpts): THREE.Matrix4 | null {
  if (
    !options.ry &&
    !options.rx &&
    !options.rz &&
    !options.sx &&
    !options.sy &&
    !options.sz &&
    x === 0 &&
    y === 0 &&
    z === 0
  )
    return null;
  _tE.set(options.rx || 0, options.ry || 0, options.rz || 0, "YXZ");
  _tQ.setFromEuler(_tE);
  _tV.set(x, y, z);
  _tS.set(options.sx || 1, options.sy || 1, options.sz || 1);
  return _L.compose(_tV, _tQ, _tS);
}

function boxSrc(width: number, height: number, depth: number): CoreGeoSrc {
  const key = "b" + width.toFixed(3) + "," + height.toFixed(3) + "," + depth.toFixed(3);
  let source = srcCache.get(key);
  if (source) return source;
  const x0 = -width / 2;
  const x1 = width / 2;
  const y0 = 0;
  const y1 = height;
  const z0 = -depth / 2;
  const z1 = depth / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const addFace = (a: CoreVec3, b: CoreVec3, c: CoreVec3, d: CoreVec3, normal: CoreVec3) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) normals.push(...normal);
  };
  addFace([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  addFace([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  addFace([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  addFace([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  addFace([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  addFace([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  source = {
    pos: new Float32Array(positions),
    nor: new Float32Array(normals),
    n: 36,
    min: [x0, y0, z0],
    max: [x1, y1, z1],
  };
  srcCache.set(key, source);
  return source;
}

function geoArrays(geometry: THREE.BufferGeometry): CoreGeoSrc {
  geometry.computeBoundingBox();
  const boundingBox = geometry.boundingBox;
  if (!boundingBox) throw new Error("computeBoundingBox() left no bounding box");
  const positions = geometry.getAttribute("position");
  return {
    pos: positions.array,
    nor: geometry.getAttribute("normal").array,
    n: positions.count,
    min: boundingBox.min.toArray(),
    max: boundingBox.max.toArray(),
  };
}

function geoSrc(key: string, makeGeometry: () => THREE.BufferGeometry, flat = true): CoreGeoSrc {
  let source = srcCache.get(key);
  if (source) return source;
  let geometry = makeGeometry();
  if (geometry.index) geometry = geometry.toNonIndexed();
  if (flat) geometry.computeVertexNormals();
  source = geoArrays(geometry);
  srcCache.set(key, source);
  return source;
}

function hash3f(x: number, y: number, z: number): number {
  return hash2(Math.round(x * 997) + Math.round(z * 131), Math.round(y * 619));
}

function jitterGeo(geometry: THREE.BufferGeometry, amount: number): void {
  const positions = geometry.getAttribute("position");
  const vertex = new V3();
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i);
    const length = vertex.length() || 1;
    const jitter = hash3f(vertex.x, vertex.y, vertex.z);
    vertex.multiplyScalar(1 + ((jitter - 0.5) * 2 * amount) / length);
    positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
}
