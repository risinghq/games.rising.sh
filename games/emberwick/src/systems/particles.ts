// ============================================================================
//  Systems: particles, light pool, day/night, cutaway, camera, input, AI
// ============================================================================
import * as THREE from "three";
import { R, TAU, lerp, pick, rnd } from "../core/shared.js";
import type { CoreEmitter } from "../core/emitters.js";
import type { Building } from "../core/geometry/building-state.js";
import { scene } from "../registry/scene.js";
import { UG } from "../under/state.js";
import type { ActorEntity } from "../chars/types.js";

// ---- particles ---------------------------------------------------------------
interface ActorParticleOpts {
  grav?: number;
  drag?: number;
  spin?: number;
  kind?: number;
  ly?: number;
  shape?: number;
}
export interface ActorGlow {
  list: CoreEmitter[];
  colA: Float32Array;
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  pos: Float32Array;
  posAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  pts: THREE.Points;
  mat: THREE.ShaderMaterial;
}
export interface ActorTimeKey {
  h: number;
  sun: number;
  si: number;
  sky: number;
  gnd: number;
  hi: number;
  fog: number;
  top: number;
  hor: number;
  ex: number;
  n: number;
}
export interface ActorCut {
  b: Building | null;
  f: number;
  enabled: boolean;
  occ: boolean;
  occK: number;
  faded: number;
}
export interface ActorHook {
  (b: Building | null, f: number): void;
}
export interface ActorCam {
  yaw: number;
  yawT: number;
  pitch: number;
  dist: number;
  distT: number;
  tgt: THREE.Vector3;
  intro: boolean;
  introA: number;
  inK: number;
  focus: {
    x: number;
    y: number;
    z: number;
    dist?: number;
    rate?: number;
    pts?: { x: number; y: number; z: number; raw?: boolean }[];
  } | null;
  talk: { x: number; y: number; z: number; smoothY: number } | null;
  shake: number;
  dlgK: number;
  _dlgEl: HTMLElement | null;
}
interface ActorJoy {
  id: number;
  x: number;
  y: number;
  x0: number;
  y0: number;
  t: number;
  moved: number;
}
interface ActorDrag {
  x: number;
  y: number;
  id: number;
  btn: number;
  moved: number;
  t: number;
}
export interface ActorGoal {
  x: number;
  z: number;
  reach: number;
  act(): void;
  c?: ActorEntity;
  d?: number;
  [key: string]: unknown;
}
export interface ActorInput {
  jx: number;
  jy: number;
  joy: ActorJoy | null;
  drag: ActorDrag | null;
  target: THREE.Vector3 | null;
  goal: ActorGoal | null;
  run: boolean;
  mx: number;
  my: number;
  mT: number;
}
export interface ActorTrailPt {
  x: number;
  y: number;
  z: number;
  d: number;
}
export interface ActorPv {
  vx: number;
  vz: number;
  stuck: number;
  side: number;
  sideT: number;
  dashT: number;
  dashDir: [number, number];
  dashCd: number;
  iframes: number;
  stepD: number;
}
export interface ActorSpot {
  id?: string;
  x: number;
  y?: number;
  z: number;
  r?: number;
  ug?: boolean;
  verb?: string | (() => string);
  name: string | (() => string);
  title?: string;
  when?(): boolean;
  act(): void;
  done?: boolean;
  [key: string]: unknown;
}
export interface ActorInteractable {
  kind: string;
  x: number;
  z: number;
  y?: number;
  ug?: boolean;
  verb?: string;
  name: string;
  title?: string;
  reach?: number;
  act(): void;
  c?: ActorEntity;
  sc?: number;
  d?: number;
  [key: string]: unknown;
}

export const PUni = { uScale: { value: 800 } };
export const P_VS = `attribute vec4 pcol; attribute float psize; attribute vec2 pshape;
uniform float uScale; varying vec4 vC; varying vec2 vS;
void main(){ vC = pcol; vS = pshape; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = psize * uScale / max(0.5, -mv.z); }`;
export const P_FS = `varying vec4 vC; varying vec2 vS;
void main(){
  vec2 p = gl_PointCoord - 0.5; float a;
  if (vS.x < 0.5) { a = smoothstep(0.5, 0.0, length(p)); a *= a; }
  else if (vS.x < 1.5) { float cs = cos(vS.y), sn = sin(vS.y); vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y); q.x *= 2.3; a = 1.0 - smoothstep(0.36, 0.46, length(q)); }
  else { a = smoothstep(0.5, 0.15, length(p)); }
  gl_FragColor = vec4(vC.rgb, vC.a * a);
  if (gl_FragColor.a < 0.003) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
class PSys {
  max: number;
  n = 0;
  pos: Float32Array;
  vel: Float32Array;
  col: Float32Array;
  size: Float32Array;
  shape: Float32Array;
  age: Float32Array;
  life: Float32Array;
  s0: Float32Array;
  s1: Float32Array;
  a0: Float32Array;
  a1: Float32Array;
  grav: Float32Array;
  drag: Float32Array;
  spin: Float32Array;
  kind: Uint8Array;
  seed: Float32Array;
  ly: Uint8Array;
  aPos: THREE.BufferAttribute;
  aCol: THREE.BufferAttribute;
  aSize: THREE.BufferAttribute;
  aShape: THREE.BufferAttribute;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  pts: THREE.Points;
  constructor(max: number, additive: boolean) {
    this.max = max;
    this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.shape = new Float32Array(max * 2);
    this.vel = new Float32Array(max * 3);
    this.age = new Float32Array(max);
    this.life = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.a0 = new Float32Array(max);
    this.a1 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.spin = new Float32Array(max);
    this.kind = new Uint8Array(max);
    this.seed = new Float32Array(max);
    this.ly = new Uint8Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.aShape = new THREE.BufferAttribute(this.shape, 2).setUsage(
      THREE.DynamicDrawUsage,
    );
    g.setAttribute("position", this.aPos);
    g.setAttribute("pcol", this.aCol);
    g.setAttribute("psize", this.aSize);
    g.setAttribute("pshape", this.aShape);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: PUni,
      vertexShader: P_VS,
      fragmentShader: P_FS,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = additive ? 6 : 5;
    scene.add(this.pts);
  }
  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    s0: number,
    s1: number,
    c: THREE.Color,
    a0: number,
    a1: number,
    o: ActorParticleOpts = {},
  ): void {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.col[i * 4] = c.r;
    this.col[i * 4 + 1] = c.g;
    this.col[i * 4 + 2] = c.b;
    this.col[i * 4 + 3] = a0;
    this.age[i] = 0;
    this.life[i] = life;
    this.s0[i] = s0;
    this.s1[i] = s1;
    this.a0[i] = a0;
    this.a1[i] = a1;
    this.grav[i] = o.grav || 0;
    this.drag[i] = o.drag || 0;
    this.spin[i] = o.spin || 0;
    this.kind[i] = o.kind || 0;
    this.seed[i] = R() * 100;
    this.ly[i] = o.ly ?? 0;
    this.shape[i * 2] = o.shape || 0;
    this.shape[i * 2 + 1] = R() * 6;
    this.size[i] = s0;
  }
  kill(i: number) {
    const j = --this.n;
    if (i === j) return;
    const cp3 = (a: Float32Array | Uint8Array) => {
      a[i * 3] = a[j * 3]!;
      a[i * 3 + 1] = a[j * 3 + 1]!;
      a[i * 3 + 2] = a[j * 3 + 2]!;
    };
    cp3(this.pos);
    cp3(this.vel);
    for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[j * 4 + k]!;
    for (const a of [
      this.age,
      this.life,
      this.s0,
      this.s1,
      this.a0,
      this.a1,
      this.grav,
      this.drag,
      this.spin,
      this.kind,
      this.seed,
      this.size,
      this.ly,
    ])
      a[i] = a[j]!;
    this.shape[i * 2] = this.shape[j * 2]!;
    this.shape[i * 2 + 1] = this.shape[j * 2 + 1]!;
  }
  update(dt: number, t: number) {
    const hideS = UG.surfHidden || UG.dir > 0,
      hideU = !UG.ugShown;
    for (let i = 0; i < this.n; i++) {
      const age = (this.age[i]! += dt),
        life = this.life[i]!;
      if (age >= life) {
        this.kill(i);
        i--;
        continue;
      }
      const u = age / life,
        i3 = i * 3,
        k = this.kind[i];
      const dr = Math.exp(-this.drag[i]! * dt);
      this.vel[i3]! *= dr;
      this.vel[i3 + 2]! *= dr;
      this.vel[i3 + 1] = this.vel[i3 + 1]! * dr - this.grav[i]! * dt;
      if (k === 1) {
        const s = this.seed[i]!;
        this.vel[i3]! += Math.sin(t * 1.3 + s) * 0.9 * dt;
        this.vel[i3 + 2]! += Math.cos(t * 1.1 + s * 1.7) * 0.9 * dt;
        this.vel[i3 + 1]! += Math.sin(t * 0.9 + s * 3) * 0.4 * dt;
      }
      if (k === 2) {
        const s = this.seed[i]!;
        this.vel[i3] = Math.sin(t * 1.6 + s) * 0.55;
      }
      this.pos[i3]! += this.vel[i3]! * dt;
      this.pos[i3 + 1]! += this.vel[i3 + 1]! * dt;
      this.pos[i3 + 2]! += this.vel[i3 + 2]! * dt;
      this.size[i] = lerp(this.s0[i]!, this.s1[i]!, u);
      let a = lerp(this.a0[i]!, this.a1[i]!, u);
      if (k === 1) a *= 0.5 + 0.5 * Math.sin(t * 3 + this.seed[i]! * 7);
      if (u < 0.12) a *= u / 0.12;
      const ly = this.ly[i];
      if ((ly === 0 && hideS) || (ly === 1 && hideU)) a = 0;
      this.col[i * 4 + 3] = a;
      this.shape[i * 2 + 1]! += this.spin[i]! * dt;
    }
    this.geo.setDrawRange(0, this.n);
    this.aPos.needsUpdate =
      this.aCol.needsUpdate =
      this.aSize.needsUpdate =
      this.aShape.needsUpdate =
        true;
  }
}
export const PS = {} as { n: PSys; a: PSys }; // normal & additive systems
export function initParticles() {
  PS.n = new PSys(2600, false);
  PS.a = new PSys(3000, true);
}
export const _pc = new THREE.Color();
export function burst(x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU),
      s = rnd(1.5, 4.5);
    PS.a.spawn(
      x,
      y,
      z,
      Math.cos(a) * s * 0.6,
      rnd(1.5, 4),
      Math.sin(a) * s * 0.6,
      rnd(0.25, 0.6),
      0.09,
      0.02,
      _pc.set(pick([0xffc060, 0xff8a2a, 0xfff0a0])),
      1.6,
      0,
      { grav: 9, shape: 2 },
    );
  }
}
