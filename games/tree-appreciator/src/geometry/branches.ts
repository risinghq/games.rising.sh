import * as THREE from "three";
import { perpBasis } from "../skeleton/index.js";
import type { Branch, Tree } from "../types.js";
import { RNG, TAU, V3, lerp, lin, smooth } from "../util.js";

const ROOT_SIDES = 7;
const UV_RING_LENGTH = 1.05;
const UV_V_LENGTH = 1.6;

function sidesFor(T: Tree, b: Branch): number {
  if (b.isRoot) return ROOT_SIDES;
  if (b.level === 0)
    return b.forkDepth
      ? Math.max(8, T.spec.trunk.radial - 2)
      : T.spec.trunk.radial;
  return T.spec.levels[b.level - 1]?.radial || 4;
}

/** The bark colour of a branch: the trunk's, drifting to the twig colour with each level. */
function levelBarkColor(T: Tree, b: Branch): THREE.Color {
  const twigMix = b.isRoot
    ? 0.1
    : ([0, T.specKey === "birch" ? 0.15 : 0.25, 0.7][b.level] ?? 1);
  const variation = new RNG(b.seed ^ 0xabcdef).range(0.9, 1.1);
  return lin(T.spec.bark.color)
    .lerp(lin(T.spec.bark.twig), twigMix)
    .multiplyScalar(variation);
}

const SNOW = lin("#f3f6fa");
const STUB = lin("#d9c49d");
const STUB_DARK = lin("#3b3129");

/** Interleaved attributes of every branch tube, filled vertex by vertex. */
class TubeBuffers {
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly uv: Float32Array;
  private readonly col: Float32Array;
  private readonly center: Float32Array;
  private readonly prev: Float32Array;
  private readonly time: Float32Array;
  private readonly idx: Uint16Array | Uint32Array;
  vertexCount = 0;
  private indexCount = 0;

  constructor(vertices: number, indices: number) {
    this.pos = new Float32Array(vertices * 3);
    this.nor = new Float32Array(vertices * 3);
    this.uv = new Float32Array(vertices * 2);
    this.col = new Float32Array(vertices * 3);
    this.center = new Float32Array(vertices * 3);
    this.prev = new Float32Array(vertices * 3);
    this.time = new Float32Array(vertices * 2);
    this.idx =
      vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  }

  /** `center` and `prev` are the spine points the vertex grows from and out of. */
  vertex(
    p: THREE.Vector3,
    n: THREE.Vector3,
    u: number,
    v: number,
    c: { r: number; g: number; b: number },
    center: THREE.Vector3,
    prev: THREE.Vector3,
    grownFrom: number,
    grownBy: number,
  ): number {
    const i = this.vertexCount++;
    p.toArray(this.pos, i * 3);
    n.toArray(this.nor, i * 3);
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = v;
    this.col[i * 3] = c.r;
    this.col[i * 3 + 1] = c.g;
    this.col[i * 3 + 2] = c.b;
    center.toArray(this.center, i * 3);
    prev.toArray(this.prev, i * 3);
    this.time[i * 2] = grownFrom;
    this.time[i * 2 + 1] = grownBy;
    return i;
  }

  positionOf(i: number, out: THREE.Vector3): THREE.Vector3 {
    return out.fromArray(this.pos, i * 3);
  }

  triangle(a: number, b: number, c: number): void {
    this.idx[this.indexCount++] = a;
    this.idx[this.indexCount++] = b;
    this.idx[this.indexCount++] = c;
  }

  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    g.setAttribute("aCenter", new THREE.BufferAttribute(this.center, 3));
    g.setAttribute("aPrev", new THREE.BufferAttribute(this.prev, 3));
    g.setAttribute("aT", new THREE.BufferAttribute(this.time, 2));
    g.setIndex(new THREE.BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** A cross-section frame carried along a spine by parallel transport. */
class SpineFrame {
  readonly tangent = new V3();
  readonly normal = new V3();
  readonly binormal = new V3();
  private readonly lastTangent = new V3();
  private readonly axis = new V3();

  at(pts: readonly THREE.Vector3[], i: number): void {
    const last = pts.length - 1;
    this.tangent
      .copy(pts[Math.min(i + 1, last)]!)
      .sub(pts[Math.max(i - 1, 0)]!)
      .normalize();
    if (i === 0) {
      perpBasis(this.tangent, this.normal, this.binormal);
    } else {
      this.axis.crossVectors(this.lastTangent, this.tangent);
      const sine = this.axis.length();
      if (sine > 1e-6) {
        const angle = Math.atan2(sine, this.lastTangent.dot(this.tangent));
        this.normal.applyAxisAngle(this.axis.multiplyScalar(1 / sine), angle);
      }
      this.normal
        .addScaledVector(this.tangent, -this.normal.dot(this.tangent))
        .normalize();
      this.binormal.crossVectors(this.tangent, this.normal).normalize();
    }
    this.lastTangent.copy(this.tangent);
  }
}

/** Darker near the ground, snow on upward-facing bark in winter. */
function shadeBark(
  base: THREE.Color,
  b: Branch,
  p: THREE.Vector3,
  normalY: number,
  winter: boolean,
  out: THREE.Color,
): THREE.Color {
  out.copy(base);
  if (b.level === 0 && !b.forkDepth)
    out.multiplyScalar(0.72 + 0.28 * smooth(0.0, 1.1, p.y));
  if (b.isRoot) out.multiplyScalar(0.85);
  if (winter && !b.noSnow) {
    const snow =
      smooth(0.18, 0.62, normalY) *
      (b.level >= 3 ? 0.6 : 1) *
      (p.y > 0.4 ? 1 : 0);
    out.lerp(SNOW, snow);
  }
  return out;
}

export function buildBranchGeometry(T: Tree): THREE.BufferGeometry {
  const list = T.branches.filter((b) => !b.gone);
  let vertices = 0,
    indices = 0;
  for (const b of list) {
    const sides = sidesFor(T, b);
    vertices += b.pts.length * (sides + 1);
    indices += (b.pts.length - 1) * sides * 6;
    if (b.snapped) {
      vertices += sides + 1;
      indices += sides * 3;
    }
  }
  const buf = new TubeBuffers(vertices, indices);
  const winter = T.season === "winter";
  for (const b of list) {
    const sides = sidesFor(T, b);
    const first = buf.vertexCount;
    const frame = addTube(buf, b, sides, levelBarkColor(T, b), winter);
    if (b.snapped) addStubCap(buf, b, sides, first, frame.tangent);
  }
  return buf.toGeometry();
}

/** Time a spine point appears while the tree grows. */
function ringTime(b: Branch, i: number): number {
  return b.ringT ? b.ringT[i]! : lerp(b.t0, b.t1, i / (b.pts.length - 1));
}

function addTube(
  buf: TubeBuffers,
  b: Branch,
  sides: number,
  base: THREE.Color,
  winter: boolean,
): SpineFrame {
  const rings = b.pts.length;
  const around = Math.max(1, Math.round((b.rads[0]! * TAU) / UV_RING_LENGTH));
  const frame = new SpineFrame();
  const point = new V3();
  const out = new V3();
  const shade = new THREE.Color();
  const first = buf.vertexCount;
  let along = 0;
  for (let i = 0; i < rings; i++) {
    const p = b.pts[i]!;
    frame.at(b.pts, i);
    if (i > 0) along += p.distanceTo(b.pts[i - 1]!);
    const time = ringTime(b, i);
    const prevTime = i === 0 ? time - 0.004 : ringTime(b, i - 1);
    const prev = b.pts[Math.max(i - 1, 0)]!;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      out
        .copy(frame.normal)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(frame.binormal, Math.sin(a));
      point.copy(p).addScaledVector(out, b.rads[i]!);
      shadeBark(base, b, p, out.y, winter, shade);
      buf.vertex(
        point,
        out,
        (j / sides) * around,
        along / UV_V_LENGTH,
        shade,
        p,
        prev,
        prevTime,
        time,
      );
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = first + i * (sides + 1) + j;
      const c = a + sides + 1;
      buf.triangle(a, a + 1, c);
      buf.triangle(a + 1, c + 1, c);
    }
  }
  return frame;
}

/** A snapped branch ends in a pale, jagged cap pointing along its last tangent. */
function addStubCap(
  buf: TubeBuffers,
  b: Branch,
  sides: number,
  firstVertex: number,
  tangent: THREE.Vector3,
): void {
  const last = b.pts.length - 1;
  const tip = b.pts[last]!;
  const prev = b.pts[last - 1]!;
  const time = b.ringT ? b.ringT[last]! : b.t1;
  const prevTime = b.ringT ? b.ringT[last - 1]! : b.t1;
  const ringStart = firstVertex + last * (sides + 1);
  const put = (p: THREE.Vector3, color: THREE.Color) =>
    buf.vertex(p, tangent, 0.5, 0.5, color, tip, prev, prevTime, time);

  const center = put(
    tip.clone().addScaledVector(tangent, b.rads[last]! * 0.25),
    STUB,
  );
  const ringPoint = new V3();
  const jagged = STUB.clone().lerp(STUB_DARK, 0.25);
  for (let j = 0; j < sides; j++) {
    put(buf.positionOf(ringStart + j, ringPoint), j % 2 ? STUB : jagged);
  }
  for (let j = 0; j < sides; j++) {
    buf.triangle(center, center + 1 + j, center + 1 + ((j + 1) % sides));
  }
}
