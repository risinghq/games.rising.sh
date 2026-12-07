// Primitive constructors. Each places its shape in the builder's current frame at (x, y, z),
// builds or reuses cached geometry, and emits it. `pattern` selects the surface texture.
// Source cache keys only need to be unique per shape, so they list every parameter that
// changes the geometry.
import * as THREE from "three";
import type { CoreVec2, CoreVec3 } from "../shared.js";
import { PI, TAU, V3 } from "../shared.js";
import { PAT } from "../materials/pattern-ids-uniforms.js";
import type { CoreEmitOpts } from "./emission.js";
import { emit } from "./emission.js";
import { placeL } from "./placement.js";
import type { CoreGeoSrc } from "./geometry-sources.js";
import { boxSrc, geoArrays, geoSrc, jitterGeo } from "./geometry-sources.js";
import { gy } from "./build-context.js";

function emitPlaced(
  source: CoreGeoSrc,
  x: number,
  y: number,
  z: number,
  color: THREE.ColorRepresentation,
  pattern: number,
  options: CoreEmitOpts,
): void {
  emit(source, placeL(x, y, z, options), color, pattern, options);
}

// Corners are [x, z] pairs; shapes lie in the XY plane, so z is flipped to match the later
// rotation onto the ground plane.
function groundOutline(corners: CoreVec2[]): THREE.Vector2[] {
  return corners.map(([x, z]) => new THREE.Vector2(x, -z));
}

// A box whose base sits at y and which is centred on x and z.
export function box(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts = {},
): void {
  emitPlaced(boxSrc(width, height, depth), x, y, z, color, pattern, options);
}

// A cylinder or cone frustum standing on y. `r0` turns the segments around the axis, `open`
// leaves off the caps and `smooth` keeps rounded normals.
export function cyl(
  x: number,
  y: number,
  z: number,
  topRadius: number,
  bottomRadius: number,
  height: number,
  segments: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts & {
    open?: boolean;
    smooth?: boolean;
    r0?: number;
  } = {},
): void {
  const { open = false, smooth = false, r0: turn = 0 } = options;
  const key = `c${topRadius},${bottomRadius},${height},${segments},${+open},${+smooth},${turn}`;
  const source = geoSrc(
    key,
    () => {
      const geometry = new THREE.CylinderGeometry(
        topRadius,
        bottomRadius,
        height,
        segments,
        1,
        open,
      );
      geometry.translate(0, height / 2, 0);
      if (turn) geometry.rotateY(turn);
      return geometry;
    },
    !smooth,
  );
  emitPlaced(source, x, y, z, color, pattern, options);
}

// A faceted sphere, centred on y. `det` is the icosahedron detail level and `jit` roughens the
// surface by that fraction of the radius.
export function sph(
  x: number,
  y: number,
  z: number,
  radius: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts & { det?: number; jit?: number; smooth?: boolean } = {},
): void {
  const { det: detail = 1, jit: roughness = 0, smooth = false } = options;
  const source = geoSrc(
    `s${radius},${detail},${roughness},${+smooth}`,
    () => {
      const geometry = new THREE.IcosahedronGeometry(radius, detail);
      if (roughness) jitterGeo(geometry, roughness * radius);
      return geometry;
    },
    !smooth,
  );
  emitPlaced(source, x, y, z, color, pattern, options);
}

const BALL_DEFAULT_WIDTH_SEGMENTS = 10;
const BALL_DEFAULT_HEIGHT_SEGMENTS = 7;

// A smooth UV sphere.
export function ball(
  x: number,
  y: number,
  z: number,
  radius: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts & { ws?: number; hs?: number } = {},
): void {
  const widthSegments = options.ws || BALL_DEFAULT_WIDTH_SEGMENTS;
  const heightSegments = options.hs || BALL_DEFAULT_HEIGHT_SEGMENTS;
  const source = geoSrc(
    `u${radius},${widthSegments},${heightSegments}`,
    () => new THREE.SphereGeometry(radius, widthSegments, heightSegments),
    false,
  );
  emitPlaced(source, x, y, z, color, pattern, options);
}

// Spins a [radius, height] profile around the vertical axis.
export function lathe(
  x: number,
  y: number,
  z: number,
  profile: CoreVec2[],
  segments: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts & { smooth?: boolean } = {},
): void {
  const { smooth = false } = options;
  const profileKey = profile
    .map(([r, h]) => `${r.toFixed(3)}:${h.toFixed(3)}`)
    .join(";");
  const source = geoSrc(
    `l${profileKey}|${segments}${smooth ? "s" : ""}`,
    () =>
      new THREE.LatheGeometry(
        profile.map(([r, h]) => new THREE.Vector2(r, h)),
        segments,
      ),
    !smooth,
  );
  emitPlaced(source, x, y, z, color, pattern, options);
}

// A ring of tube radius `tubeRadius` round a circle of `radius`. `arc` cuts it short.
export function torus(
  x: number,
  y: number,
  z: number,
  radius: number,
  tubeRadius: number,
  radialSegments: number,
  tubularSegments: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts & { arc?: number } = {},
): void {
  const arc = options.arc || TAU;
  const source = geoSrc(
    `t${radius},${tubeRadius},${radialSegments},${tubularSegments},${arc}`,
    () =>
      new THREE.TorusGeometry(
        radius,
        tubeRadius,
        radialSegments,
        tubularSegments,
        arc,
      ),
    true,
  );
  emitPlaced(source, x, y, z, color, pattern, options);
}

const PUMPKIN_LOBES = 8;
const PUMPKIN_LOBE_DEPTH = 0.09;
const PUMPKIN_SQUASH = 0.72;
const PUMPKIN_WIDTH_SEGMENTS = 16;
const PUMPKIN_HEIGHT_SEGMENTS = 9;
const PUMPKIN_ORANGE = 0xd8661c;
const PUMPKIN_STEM_COLOR = 0x5a4a1e;

// A squashed sphere with vertical ribs, standing on y = 0.
export function pumpkinSrc(radius: number): CoreGeoSrc {
  return geoSrc(
    `pk${radius}`,
    () => {
      const geometry = new THREE.SphereGeometry(
        radius,
        PUMPKIN_WIDTH_SEGMENTS,
        PUMPKIN_HEIGHT_SEGMENTS,
      );
      const positions = geometry.getAttribute("position");
      const vertex = new V3();
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i);
        const angleAroundAxis = Math.atan2(vertex.z, vertex.x);
        const ribScale =
          1 + PUMPKIN_LOBE_DEPTH * Math.cos(angleAroundAxis * PUMPKIN_LOBES);
        positions.setXYZ(
          i,
          vertex.x * ribScale,
          vertex.y * PUMPKIN_SQUASH,
          vertex.z * ribScale,
        );
      }
      geometry.translate(0, radius * PUMPKIN_SQUASH, 0);
      geometry.computeVertexNormals();
      return geometry;
    },
    false,
  );
}

// A pumpkin resting on the terrain below (x, z), with its stem.
export function pumpkin(
  x: number,
  y: number,
  z: number,
  radius: number,
  color: THREE.ColorRepresentation = PUMPKIN_ORANGE,
  options: CoreEmitOpts = {},
): void {
  const groundY = y + gy(x, z);
  emitPlaced(pumpkinSrc(radius), x, groundY, z, color, PAT.NOISE, options);
  const stemY = groundY + radius * 1.4;
  cyl(
    x,
    stemY,
    z,
    radius * 0.07,
    radius * 0.1,
    radius * 0.3,
    5,
    PUMPKIN_STEM_COLOR,
    0,
    {
      rz: 0.25,
    },
  );
}

// A triangular prism: a house end wall with its peak at `height`, `thickness` along x.
function gableSrc(
  width: number,
  height: number,
  thickness: number,
): CoreGeoSrc {
  return geoSrc(
    `g${width},${height},${thickness}`,
    () => {
      const outline = new THREE.Shape();
      outline.moveTo(-width / 2, 0);
      outline.lineTo(width / 2, 0);
      outline.lineTo(0, height);
      outline.lineTo(-width / 2, 0);
      const geometry = new THREE.ExtrudeGeometry(outline, {
        depth: thickness,
        bevelEnabled: false,
      });
      geometry.translate(0, 0, -thickness / 2);
      geometry.rotateY(PI / 2);
      return geometry;
    },
    true,
  );
}

export function gable(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  thickness: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts = {},
): void {
  emitPlaced(
    gableSrc(width, height, thickness),
    x,
    y,
    z,
    color,
    pattern,
    options,
  );
}

// A flat floor or deck: the [x, z] outline with optional holes, raised to y, `thickness` thick.
// Built per call and not cached, because outlines rarely repeat.
export function slab(
  outline: CoreVec2[],
  holes: CoreVec2[][] | null | undefined,
  y: number,
  thickness: number,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts = {},
): void {
  const shape = new THREE.Shape(groundOutline(outline));
  for (const hole of holes || [])
    shape.holes.push(new THREE.Path(groundOutline(hole)));

  let geometry: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geometry.rotateX(-PI / 2);
  geometry.translate(0, y, 0);
  if (geometry.index) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  emit(geoArrays(geometry), null, color, pattern, options);
}

// One unit normal per triangle, repeated for its three vertices.
function flatNormals(vertices: number[]): Float32Array {
  const normals = new Float32Array(vertices.length);
  const first = new V3();
  const edgeToSecond = new V3();
  const edgeToThird = new V3();
  const vertexCount = vertices.length / 3;
  for (let triangleStart = 0; triangleStart < vertexCount; triangleStart += 3) {
    const offset = triangleStart * 3;
    first.fromArray(vertices, offset);
    edgeToSecond.fromArray(vertices, offset + 3).sub(first);
    edgeToThird.fromArray(vertices, offset + 6).sub(first);
    const normal = edgeToSecond.cross(edgeToThird).normalize();
    for (let corner = 0; corner < 3; corner++) {
      normals.set([normal.x, normal.y, normal.z], offset + corner * 3);
    }
  }
  return normals;
}

function boundsOf(vertices: number[]): { min: CoreVec3; max: CoreVec3 } {
  const min: CoreVec3 = [Infinity, Infinity, Infinity];
  const max: CoreVec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vertices.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = vertices[i + axis]!;
      min[axis] = Math.min(min[axis]!, value);
      max[axis] = Math.max(max[axis]!, value);
    }
  }
  return { min, max };
}

// Triangles from a flat [x, y, z, ...] list, three vertices each, wound counter-clockwise.
export function tris(
  vertices: number[],
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts = {},
): void {
  const { min, max } = boundsOf(vertices);
  const source: CoreGeoSrc = {
    pos: vertices,
    nor: flatNormals(vertices),
    n: vertices.length / 3,
    min,
    max,
  };
  emit(source, null, color, pattern, options);
}

// Two triangles a-b-c and a-c-d, wound counter-clockwise.
export function quad(
  a: CoreVec3,
  b: CoreVec3,
  c: CoreVec3,
  d: CoreVec3,
  color: THREE.ColorRepresentation,
  pattern = 0,
  options: CoreEmitOpts = {},
): void {
  tris([...a, ...b, ...c, ...a, ...c, ...d], color, pattern, options);
}
