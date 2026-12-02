// ============================================================================
//  Geometry batching. Everything static is emitted into Batches (flat arrays)
//  through a matrix-stack Builder, then merged into a few hundred meshes.
// ============================================================================
class Batch {
  declare P: number[];
  declare N: number[];
  declare C: number[];
  declare U: number[];
  declare D: number[];
  declare UD: number[] | null;
  declare mesh?: THREE.Mesh;
  constructor(ug = false) { this.P = []; this.N = []; this.C = []; this.U = []; this.D = []; this.UD = ug ? [] : null; }
  get count(): number { return this.P.length / 3; }
  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('pd', new THREE.Float32BufferAttribute(this.D, 4));
    if (this.UD) g.setAttribute('ud', new THREE.Float32BufferAttribute(this.UD, 4));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// spatially chunked batches so big static scenery still frustum-culls
class Chunked {
  declare size: number;
  declare map: Map<string, Batch>;
  constructor(size = 26) { this.size = size; this.map = new Map(); }
  at(x: number, z: number): Batch {
    const k = Math.floor(x / this.size) + ',' + Math.floor(z / this.size);
    let b = this.map.get(k);
    if (!b) { b = new Batch(); this.map.set(k, b); }
    return b;
  }
  build(scene: THREE.Object3D, mat: THREE.Material, cast = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const b of this.map.values()) if (b.count) {
      const m = new THREE.Mesh(b.toGeometry(), mat);
      m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
      scene.add(m); out.push(m);
      b.mesh = m;   // so things emitted into it can be found again (see EMIT_TRACK)
      b.P = []; b.N = []; b.C = []; b.U = []; b.D = []; b.UD = null;   // the data lives on the GPU now
    }
    this.map.clear();
    return out;
  }
}

type CoreEmitTarget = Batch | Chunked;
type CoreEmitRecord = [batch: Batch, firstVertex: number, count: number];
interface CoreUnderData { fy: number; ax: number; az: number; nx: number; nz: number; k: number }
interface CoreBuilder {
  tgt: CoreEmitTarget | null;
  m: THREE.Matrix4;
  st: THREE.Matrix4[];
  occ: number;
  sway: number;
  em: number;
  ground: number;
  ud: CoreUnderData;
  _e: THREE.Euler;
  _q: THREE.Quaternion;
  _t: THREE.Matrix4;
  _p: THREE.Vector3;
  _s: THREE.Vector3;
  to(t: CoreEmitTarget | null): CoreBuilder;
  reset(m?: THREE.Matrix4): CoreBuilder;
  push(x?: number, y?: number, z?: number, ry?: number, rx?: number, rz?: number, s?: number): CoreBuilder;
  pop(): CoreBuilder;
  wp(x: number, y: number, z: number): THREE.Vector3;
  wdir(x: number, y: number, z: number): THREE.Vector3;
}

const UD0: CoreUnderData = { fy: 0, ax: 0, az: 0, nx: 0, nz: 0, k: 0 };
const B: CoreBuilder = {
  tgt: null, m: new THREE.Matrix4(), st: [], occ: 1, sway: 0, em: 0, ground: -1,
  ud: UD0,   // underground per-vertex data: floor height (fy + ax*x + az*z), inward wall normal, kind (1 = cuttable wall)
  _e: new THREE.Euler(), _q: new THREE.Quaternion(), _t: new THREE.Matrix4(), _p: new V3(), _s: new V3(1, 1, 1),
  to(t) { this.tgt = t; return this; },
  reset(m) { this.m.identity(); if (m) this.m.copy(m); this.st.length = 0; return this; },
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    this.st.push(this.m.clone());
    this._e.set(rx, ry, rz, 'YXZ'); this._q.setFromEuler(this._e);
    this._p.set(x, y, z); this._s.set(s, s, s);
    this._t.compose(this._p, this._q, this._s);
    this.m.multiply(this._t);
    return this;
  },
  pop() {
    const m = this.st.pop();
    if (!m) throw new Error('B.pop() without a matching B.push()');
    this.m.copy(m);
    return this;
  },
  wp(x, y, z) { return new V3(x, y, z).applyMatrix4(this.m); },
  wdir(x, y, z) { return new V3(x, y, z).transformDirection(this.m); },
};

interface CoreGeoSrc { pos: ArrayLike<number>; nor: ArrayLike<number>; n: number; min: number[]; max: number[] }
type CoreUvMode = 0 | 1 | 2 | 3;
interface CorePlaceOpts { rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
interface CoreEmitOpts extends CorePlaceOpts {
  to?: CoreEmitTarget | null;
  ao?: number; sway?: number; swayH?: number; occ?: number; em?: number;
  uv?: CoreUvMode; uvs?: number; uo?: number; vo?: number;
}

const srcCache = new Map<string, CoreGeoSrc>();
let EMIT_TRACK: CoreEmitRecord[] | null = null;   // when an array, every emit() records [batch, firstVertex, count] into it
const _A = new V3(), _Nn = new V3(), _NM = new THREE.Matrix3(), _LNM = new THREE.Matrix3();
const _L = new THREE.Matrix4(), _tE = new THREE.Euler(), _tQ = new THREE.Quaternion(), _tV = new V3(), _tS = new V3();

function emit(src: CoreGeoSrc, L: THREE.Matrix4 | null, color: THREE.ColorRepresentation, pat: number, o: CoreEmitOpts): void {
  const dest = o.to || B.tgt;
  if (!dest) throw new Error('emit() has no target: call B.to() or pass o.to');
  let tgt: Batch;
  if (dest instanceof Chunked) {
    _tV.set((src.min[0] + src.max[0]) / 2, 0, (src.min[2] + src.max[2]) / 2);
    if (L) _tV.applyMatrix4(L);
    _tV.applyMatrix4(B.m);
    tgt = dest.at(_tV.x, _tV.z);
  } else tgt = dest;
  const P = tgt.P, N = tgt.N, Cc = tgt.C, U = tgt.U, D = tgt.D, UDa = tgt.UD, ud = B.ud;
  if (EMIT_TRACK) EMIT_TRACK.push([tgt, P.length / 3, src.n]);
  const M = B.m;
  _NM.getNormalMatrix(M);
  if (L) _LNM.getNormalMatrix(L);
  const c = col(color);
  const ao = o.ao || 0, sw = o.sway ?? B.sway, oc = o.occ ?? B.occ, em = o.em ?? B.em;
  const uvm = o.uv || 0, uvs = o.uvs || 1, uo = o.uo || 0, vo = o.vo || 0;
  const mn = src.min, mx = src.max;
  const spanY = Math.max(1e-6, mx[1] - mn[1]);
  const sx = Math.max(1e-6, mx[0] - mn[0]), sy = spanY, sz = Math.max(1e-6, mx[2] - mn[2]);
  const pos = src.pos, nor = src.nor, n = src.n;
  const swayH = o.swayH || 0;   // sway grows with local height when > 0
  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const lx = pos[i3], ly = pos[i3 + 1], lz = pos[i3 + 2];
    const nx = nor[i3], ny = nor[i3 + 1], nz = nor[i3 + 2];
    let u = 0, v = 0;
    if (uvm === 1 || uvm === 2) {
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      const dx = lx - mn[0], dy = ly - mn[1], dz = lz - mn[2];
      if (ay >= ax && ay >= az) { u = dx; v = dz; if (uvm === 2) { u /= sx; v /= sz; } }
      else if (ax >= az) { u = dz; v = dy; if (uvm === 2) { u /= sz; v /= sy; } }
      else { u = dx; v = dy; if (uvm === 2) { u /= sx; v /= sy; } }
    }
    _A.set(lx, ly, lz); _Nn.set(nx, ny, nz);
    if (L) { _A.applyMatrix4(L); _Nn.applyMatrix3(_LNM).normalize(); }
    if (uvm === 0) {
      const ax = Math.abs(_Nn.x), ay = Math.abs(_Nn.y), az = Math.abs(_Nn.z);
      if (ay >= ax && ay >= az) { u = _A.x; v = _A.z; }
      else if (ax >= az) { u = _A.z; v = _A.y; }
      else { u = _A.x; v = _A.y; }
    } else if (uvm === 3) {
      const ex = _Nn.z, ez = -_Nn.x, el = Math.hypot(ex, ez);
      if (el < 0.2) { u = _A.x; v = _A.z; }
      else {
        const exn = ex / el, ezn = ez / el;
        u = _A.x * exn + _A.z * ezn;
        const sxx = _Nn.y * ezn, syy = _Nn.z * exn - _Nn.x * ezn, szz = -_Nn.y * exn;
        v = -(_A.x * sxx + _A.y * syy + _A.z * szz);
      }
    }
    _A.applyMatrix4(M); _Nn.applyMatrix3(_NM).normalize();
    P.push(_A.x, _A.y, _A.z); N.push(_Nn.x, _Nn.y, _Nn.z);
    const k = ao ? (1 - ao) + ao * ((ly - mn[1]) / spanY) : 1;
    Cc.push(c.r * k, c.g * k, c.b * k);
    U.push(u * uvs + uo, v * uvs + vo);
    const s = swayH ? sw * clamp((ly - mn[1]) / spanY, 0, 1) : sw;
    D.push(pat, s, oc, em);
    if (UDa) UDa.push(ud.fy + ud.ax * _A.x + ud.az * _A.z, ud.nx, ud.nz, ud.k);
  }
}

function placeL(x: number, y: number, z: number, o: CorePlaceOpts): THREE.Matrix4 | null {
  if (!o.ry && !o.rx && !o.rz && !o.sx && !o.sy && !o.sz && x === 0 && y === 0 && z === 0) return null;
  _tE.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _tQ.setFromEuler(_tE);
  _tV.set(x, y, z); _tS.set(o.sx || 1, o.sy || 1, o.sz || 1);
  return _L.compose(_tV, _tQ, _tS);
}

function boxSrc(w: number, h: number, d: number): CoreGeoSrc {
  const key = 'b' + w.toFixed(3) + ',' + h.toFixed(3) + ',' + d.toFixed(3);
  let s = srcCache.get(key);
  if (s) return s;
  const x0 = -w / 2, x1 = w / 2, y0 = 0, y1 = h, z0 = -d / 2, z1 = d / 2;
  const pos: number[] = [], nor: number[] = [];
  const q = (a: CoreVec3, b: CoreVec3, c: CoreVec3, e: CoreVec3, nn: CoreVec3) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); for (let i = 0; i < 6; i++) nor.push(...nn); };
  q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  s = { pos: new Float32Array(pos), nor: new Float32Array(nor), n: 36, min: [x0, y0, z0], max: [x1, y1, z1] };
  srcCache.set(key, s);
  return s;
}

function geoArrays(g: THREE.BufferGeometry): CoreGeoSrc {
  g.computeBoundingBox();
  const bb = g.boundingBox;
  if (!bb) throw new Error('computeBoundingBox() left no bounding box');
  const p = g.getAttribute('position');
  return { pos: p.array, nor: g.getAttribute('normal').array, n: p.count, min: bb.min.toArray(), max: bb.max.toArray() };
}

function geoSrc(key: string, make: () => THREE.BufferGeometry, flat = true): CoreGeoSrc {
  let s = srcCache.get(key);
  if (s) return s;
  let g = make();
  if (g.index) g = g.toNonIndexed();
  if (flat) g.computeVertexNormals();
  s = geoArrays(g);
  srcCache.set(key, s);
  return s;
}

function hash3f(x: number, y: number, z: number): number { return hash2(Math.round(x * 997) + Math.round(z * 131), Math.round(y * 619)); }
function jitterGeo(g: THREE.BufferGeometry, amt: number): void {
  const p = g.getAttribute('position'), v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const len = v.length() || 1;
    const k = hash3f(v.x, v.y, v.z);
    v.multiplyScalar(1 + ((k - 0.5) * 2 * amt) / len);
    p.setXYZ(i, v.x, v.y, v.z);
  }
}

// --- primitives (frame coordinates; boxes/cylinders are bottom-anchored) ----
function box(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void { emit(boxSrc(w, h, d), placeL(x, y, z, o), c, pat, o); }
function cyl(x: number, y: number, z: number, rt: number, rb: number, h: number, seg: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts & { open?: boolean; smooth?: boolean; r0?: number } = {}): void {
  const s = geoSrc(`c${rt},${rb},${h},${seg},${o.open ? 1 : 0},${o.smooth ? 1 : 0},${o.r0 || 0}`, () => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open);
    g.translate(0, h / 2, 0);
    if (o.r0) g.rotateY(o.r0);
    return g;
  }, !o.smooth);
  emit(s, placeL(x, y, z, o), c, pat, o);
}
function sph(x: number, y: number, z: number, r: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts & { det?: number; jit?: number; smooth?: boolean } = {}): void {
  const det = o.det ?? 1;
  const s = geoSrc(`s${r},${det},${o.jit || 0},${o.smooth ? 1 : 0}`, () => {
    const g = new THREE.IcosahedronGeometry(r, det);
    if (o.jit) jitterGeo(g, o.jit * r);
    return g;
  }, !o.smooth);
  emit(s, placeL(x, y, z, o), c, pat, o);
}
function ball(x: number, y: number, z: number, r: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts & { ws?: number; hs?: number } = {}): void { // smooth uv-sphere (fruit, bread, heads)
  const ws = o.ws || 10, hs = o.hs || 7;
  const s = geoSrc(`u${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs), false);
  emit(s, placeL(x, y, z, o), c, pat, o);
}
function lathe(x: number, y: number, z: number, pts: CoreVec2[], seg: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts & { smooth?: boolean } = {}): void {
  const key = 'l' + pts.map((p) => p[0].toFixed(3) + ':' + p[1].toFixed(3)).join(';') + '|' + seg + (o.smooth ? 's' : '');
  const s = geoSrc(key, () => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), !o.smooth);
  emit(s, placeL(x, y, z, o), c, pat, o);
}
function torus(x: number, y: number, z: number, r: number, t: number, rs: number, ts: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts & { arc?: number } = {}): void {
  const s = geoSrc(`t${r},${t},${rs},${ts},${o.arc || TAU}`, () => new THREE.TorusGeometry(r, t, rs, ts, o.arc || TAU), true);
  emit(s, placeL(x, y, z, o), c, pat, o);
}
function pumpkinSrc(r: number): CoreGeoSrc {
  return geoSrc('pk' + r, () => {
    const g = new THREE.SphereGeometry(r, 16, 9);
    const p = g.getAttribute('position'), v = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = Math.atan2(v.z, v.x);
      const k = 1 + 0.09 * Math.cos(a * 8);
      p.setXYZ(i, v.x * k, v.y * 0.72, v.z * k);
    }
    g.translate(0, r * 0.72, 0);
    g.computeVertexNormals();
    return g;
  }, false);
}
function pumpkin(x: number, y: number, z: number, r: number, c: THREE.ColorRepresentation = 0xd8661c, o: CoreEmitOpts = {}): void {
  const yy = y + gy(x, z);
  emit(pumpkinSrc(r), placeL(x, yy, z, o), c, PAT.NOISE, o);
  cyl(x, yy + r * 1.4, z, r * 0.07, r * 0.1, r * 0.3, 5, 0x5a4a1e, 0, { rz: 0.25 });
}
// gable triangle prism: base along local z (width w), apex up (height h), thickness t along x
function gableSrc(w: number, h: number, t: number): CoreGeoSrc {
  return geoSrc(`g${w},${h},${t}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
    g.translate(0, 0, -t / 2);
    g.rotateY(PI / 2);
    return g;
  }, true);
}
function gable(x: number, y: number, z: number, w: number, h: number, t: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void { emit(gableSrc(w, h, t), placeL(x, y, z, o), c, pat, o); }
// arbitrary polygon slab (frame xz, may contain holes), from y to y+t
function slab(pts: CoreVec2[], holes: CoreVec2[][] | null | undefined, y: number, t: number, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void {
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
  for (const h of holes || []) sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], -p[1]))));
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
  g.rotateX(-PI / 2);
  g.translate(0, y, 0);
  if (g.index) g = g.toNonIndexed();
  g.computeVertexNormals();
  emit(geoArrays(g), null, c, pat, o);
}
// raw triangles in frame coords (flat shaded)
function tris(verts: number[], c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void {
  const n = verts.length / 3, nor = new Float32Array(verts.length);
  const a = new V3(), b = new V3(), d = new V3();
  for (let i = 0; i < n; i += 3) {
    a.fromArray(verts, i * 3); b.fromArray(verts, i * 3 + 3); d.fromArray(verts, i * 3 + 6);
    b.sub(a); d.sub(a); b.cross(d).normalize();
    for (let k = 0; k < 3; k++) nor.set([b.x, b.y, b.z], (i + k) * 3);
  }
  const mn: CoreVec3 = [1e9, 1e9, 1e9], mx: CoreVec3 = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], verts[i * 3 + k]); mx[k] = Math.max(mx[k], verts[i * 3 + k]); }
  emit({ pos: verts, nor, n, min: mn, max: mx }, null, c, pat, o);
}
function quad(a: CoreVec3, b: CoreVec3, c2: CoreVec3, d: CoreVec3, c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void { tris([...a, ...b, ...c2, ...a, ...c2, ...d], c, pat, o); }
