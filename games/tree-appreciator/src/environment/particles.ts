import * as THREE from "three";
import type { Particles as ParticleName } from "../data.js";
import { TU } from "../geometry/uniforms.js";
import { texLeafSprite, texPetal, texSoftDot } from "../textures/scenery.js";
import type { Tree } from "../types.js";
import { RNG, V3, lin } from "../util.js";

/* Ambient particles: one Points object whose motion runs in the vertex shader
   from a per-particle random seed. */

const VERTEX = `
attribute vec4 aSeed;
uniform float uTime; uniform float uSize; uniform float uScale; uniform float uMode; uniform float uAlpha;
uniform vec3 uBox; uniform vec3 uCenter; uniform vec2 uWindDir; uniform float uFall; uniform float uDrift;
varying float vAlpha; varying float vRot; varying float vTint; varying float vSquash;
void main() {
  vec3 p; float t = uTime;
  if (uMode < 0.5) {
    float speed = mix(0.45, 1.0, aSeed.w) * uFall;
    float y = mod(aSeed.y * uBox.y - t * speed, uBox.y);
    float sw = sin(t * (0.6 + aSeed.w) + aSeed.x * 20.0) * 0.7;
    vec3 drift = vec3(uWindDir.x, 0.0, uWindDir.y) * t * uDrift;
    p = vec3((aSeed.x - 0.5) * 2.0 * uBox.x, y, (aSeed.z - 0.5) * 2.0 * uBox.x) + drift + vec3(sw, 0.0, sw * 0.5);
    p.xz = mod(p.xz + uBox.x, 2.0 * uBox.x) - uBox.x;
    vAlpha = smoothstep(0.0, 0.8, y) * smoothstep(uBox.y, uBox.y - 1.5, y);
  } else {
    p = vec3((aSeed.x - 0.5) * 2.0 * uBox.x, aSeed.y * uBox.y, (aSeed.z - 0.5) * 2.0 * uBox.x);
    p += vec3(sin(t * 0.3 + aSeed.w * 40.0), sin(t * 0.23 + aSeed.x * 30.0) * 0.6, cos(t * 0.27 + aSeed.z * 50.0)) * 0.9;
    vAlpha = uMode > 1.5 ? smoothstep(0.15, 1.0, sin(t * (0.7 + aSeed.w) + aSeed.y * 30.0)) : 0.55 + 0.45 * sin(t * 0.8 + aSeed.w * 20.0);
  }
  p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.6 + 0.8 * aSeed.w) * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vRot = aSeed.x * 6.28 + t * (aSeed.w - 0.5) * 2.4;
  vSquash = 0.55 + 0.45 * abs(sin(t * (0.8 + aSeed.w * 1.4) + aSeed.z * 9.0));
  vTint = aSeed.z;
  vAlpha *= uAlpha;
}`;

const FRAGMENT = `
uniform sampler2D uTex; uniform vec3 uColA; uniform vec3 uColB; uniform float uTumble;
varying float vAlpha; varying float vRot; varying float vTint; varying float vSquash;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vRot), sn = sin(vRot);
  c = mat2(cs, -sn, sn, cs) * c;
  c.x /= mix(1.0, vSquash, uTumble);
  vec4 tx = texture2D(uTex, c + 0.5);
  if (abs(c.x) > 0.5 || abs(c.y) > 0.5) tx.a = 0.0;
  vec3 col = mix(uColA, uColB, vTint) * tx.rgb;
  gl_FragColor = vec4(col, tx.a * vAlpha);
  if (gl_FragColor.a < 0.02) discard;
  #include <encodings_fragment>
}`;

/** How the vertex shader moves a particle. */
type Motion = "fall" | "hang" | "twinkle";

const MOTION_CODE: Record<Motion, number> = { fall: 0, hang: 1, twinkle: 2 };

interface Look {
  motion: Motion;
  texture: () => THREE.Texture;
  colorA: string;
  colorB: string;
  size: number;
  fall: number;
  drift: number;
  tumble: number;
  additive: boolean;
  /** Share of the particle pool that is drawn. */
  density: number;
}

const LOOKS: Record<ParticleName | "petals", Look> = {
  petals: {
    motion: "fall",
    texture: texPetal,
    colorA: "#fbd3df",
    colorB: "#fff3f6",
    size: 0.24,
    fall: 0.5,
    drift: 0.35,
    tumble: 1,
    additive: false,
    density: 0.7,
  },
  leaves: {
    motion: "fall",
    texture: texLeafSprite,
    colorA: "#c9772e",
    colorB: "#e2b043",
    size: 0.3,
    fall: 0.6,
    drift: 0.4,
    tumble: 1,
    additive: false,
    density: 0.5,
  },
  snow: {
    motion: "fall",
    texture: texSoftDot,
    colorA: "#ffffff",
    colorB: "#eef4ff",
    size: 0.16,
    fall: 0.7,
    drift: 0.25,
    tumble: 0,
    additive: false,
    density: 1.6,
  },
  fireflies: {
    motion: "twinkle",
    texture: texSoftDot,
    colorA: "#fff2a0",
    colorB: "#d6ff8a",
    size: 0.32,
    fall: 0,
    drift: 0,
    tumble: 0,
    additive: true,
    density: 0.7,
  },
  motes: {
    motion: "hang",
    texture: texSoftDot,
    colorA: "#8a6a3a",
    colorB: "#6a5530",
    size: 0.07,
    fall: 0,
    drift: 0,
    tumble: 0,
    additive: true,
    density: 0.45,
  },
  pollen: {
    motion: "hang",
    texture: texSoftDot,
    colorA: "#6e6a50",
    colorB: "#5a5844",
    size: 0.06,
    fall: 0,
    drift: 0,
    tumble: 0,
    additive: true,
    density: 0.4,
  },
};

export type AmbientKind = keyof typeof LOOKS;

const POOL = 420;
/** The pool is drawn at this share before a look's own density scales it. */
const BASE_SHARE = 0.55;
const FADE_OUT_SECONDS = 0.8;
const FADE_IN_SECONDS = 1.5;

export class AmbientParticles {
  private readonly u = {
    uTime: TU.uTime,
    uSize: { value: 0.3 },
    uScale: { value: 600 },
    uMode: { value: 0 },
    uAlpha: { value: 0 },
    uBox: { value: new V3(8, 12, 8) },
    uCenter: { value: new V3() },
    uWindDir: TU.uWindDir,
    uFall: { value: 0.6 },
    uDrift: { value: 0.3 },
    uTex: { value: texSoftDot() },
    uColA: { value: new THREE.Color(1, 1, 1) },
    uColB: { value: new THREE.Color(1, 1, 1) },
    uTumble: { value: 0 },
  };
  private readonly material: THREE.ShaderMaterial;
  private readonly points: THREE.Points;
  /** Copies of `LOOKS`, so a level can recolour them. */
  private readonly looks = Object.fromEntries(
    Object.entries(LOOKS).map(([kind, look]) => [kind, { ...look }]),
  ) as Record<AmbientKind, Look>;
  /** What is showing. `undefined` until the first look is applied. */
  private shown: AmbientKind | null | undefined;
  private wanted: AmbientKind | null = null;

  constructor(scene: THREE.Scene) {
    const seeds = new Float32Array(POOL * 4);
    const rng = new RNG(4242);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng.next();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(POOL * 3), 3),
    );
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    this.material = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  /** Ask for a look; it cross-fades in during `update`. */
  want(kind: AmbientKind | null): void {
    this.wanted = kind;
  }

  /** Recolour a look, also while it is showing. */
  setColors(kind: AmbientKind, a: string, b: string): void {
    const look = this.looks[kind];
    look.colorA = a;
    look.colorB = b;
    if (this.shown === kind) this.show(kind);
  }

  isShowing(kind: AmbientKind): boolean {
    return this.shown === kind;
  }

  setPointScale(scale: number): void {
    this.u.uScale.value = scale;
  }

  /** The particles drift inside a box that wraps the crown. */
  fitToTree(tree: Tree): void {
    this.u.uBox.value.set(Math.max(tree.crownR + 3, 6), tree.H + 2.5, 0);
    this.u.uCenter.value.set(0, 0, 0);
  }

  update(dt: number): void {
    const alpha = this.u.uAlpha;
    if (this.wanted !== this.shown) {
      alpha.value = Math.max(0, alpha.value - dt / FADE_OUT_SECONDS);
      if (alpha.value <= 0) this.show(this.wanted);
    } else if (this.shown) {
      alpha.value = Math.min(1, alpha.value + dt / FADE_IN_SECONDS);
    }
  }

  private show(kind: AmbientKind | null): void {
    this.shown = kind;
    if (!kind) {
      this.u.uAlpha.value = 0;
      return;
    }
    const look = this.looks[kind],
      u = this.u;
    u.uMode.value = MOTION_CODE[look.motion];
    u.uTex.value = look.texture();
    u.uColA.value.copy(lin(look.colorA));
    u.uColB.value.copy(lin(look.colorB));
    u.uSize.value = look.size;
    u.uFall.value = look.fall;
    u.uDrift.value = look.drift;
    u.uTumble.value = look.tumble;
    this.material.blending = look.additive
      ? THREE.AdditiveBlending
      : THREE.NormalBlending;
    this.points.geometry.setDrawRange(
      0,
      Math.floor(POOL * BASE_SHARE * look.density),
    );
  }
}
