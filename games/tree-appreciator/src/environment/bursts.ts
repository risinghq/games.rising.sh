import * as THREE from "three";
import { texLeafSprite, texPetal, texSparkle } from "../textures/scenery.js";
import { TAU, V3 } from "../util.js";

/* Short-lived sprites thrown from a point: sparkles when something is found,
   leaves and petals in a gust. Each layer is one Points object with its own
   sprite, updated on the CPU. */

const VERTEX = `
attribute float aSize; attribute float aAlpha; attribute float aRot; attribute vec3 aCol;
uniform float uScale;
varying float vAlpha; varying float vRot; varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vAlpha = aAlpha; vRot = aRot; vCol = aCol;
}`;

const FRAGMENT = `
uniform sampler2D uTex;
varying float vAlpha; varying float vRot; varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vRot), sn = sin(vRot);
  c = mat2(cs, -sn, sn, cs) * c;
  vec4 tx = texture2D(uTex, c + 0.5);
  if (abs(c.x) > 0.5 || abs(c.y) > 0.5) tx.a = 0.0;
  gl_FragColor = vec4(vCol * tx.rgb, tx.a * vAlpha);
  if (gl_FragColor.a < 0.02) discard;
  #include <colorspace_fragment>
}`;

export type BurstLayer = "sparkle" | "leaf" | "petal";

/** How one emit throws its sprites. Every field has a default. */
export interface BurstOptions {
  count?: number;
  speed?: number;
  /** Upward bias of the launch direction. */
  up?: number;
  /** Added to every sprite's launch velocity. */
  vel?: THREE.Vector3;
  life?: number;
  size?: number;
  /** Vertical acceleration; negative falls. */
  grav?: number;
  drag?: number;
  /** Sideways wobble while airborne. */
  flutter?: number;
  /** Random offset box around the origin. */
  spread?: number;
  colors?: readonly THREE.Color[];
}

interface Sprite {
  p: THREE.Vector3;
  v: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  color: THREE.Color;
  grav: number;
  drag: number;
  flutter: number;
}

const CAPACITY = 320;
const WHITE = new THREE.Color(1, 1, 1);

class Layer {
  readonly uniforms: {
    uScale: { value: number };
    uTex: { value: THREE.Texture };
  };
  private readonly points: THREE.Points;
  private readonly sprites: Sprite[] = [];
  private readonly position = new Float32Array(CAPACITY * 3);
  private readonly size = new Float32Array(CAPACITY);
  private readonly alpha = new Float32Array(CAPACITY);
  private readonly rotation = new Float32Array(CAPACITY);
  private readonly color = new Float32Array(CAPACITY * 3);

  constructor(
    scene: THREE.Scene,
    texture: THREE.Texture,
    private readonly additive: boolean,
  ) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.position, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute("aRot", new THREE.BufferAttribute(this.rotation, 1));
    geo.setAttribute("aCol", new THREE.BufferAttribute(this.color, 3));
    this.uniforms = { uScale: { value: 600 }, uTex: { value: texture } };
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
  }

  emit(origin: THREE.Vector3, o: BurstOptions): void {
    const count = o.count || 10;
    if (this.sprites.length >= CAPACITY) this.sprites.splice(0, count);
    const rand = Math.random;
    for (let i = 0; i < count; i++) {
      const v = new V3(rand() - 0.5, rand() * 0.8 + (o.up || 0.3), rand() - 0.5)
        .normalize()
        .multiplyScalar((o.speed || 2) * (0.5 + rand() * 0.7));
      if (o.vel) v.add(o.vel);
      const p = origin.clone();
      if (o.spread)
        p.add(
          new V3(
            (rand() - 0.5) * o.spread,
            (rand() - 0.5) * o.spread,
            (rand() - 0.5) * o.spread,
          ),
        );
      this.sprites.push({
        p,
        v,
        age: 0,
        life: (o.life || 1.4) * (0.7 + rand() * 0.6),
        size: (o.size || 0.3) * (0.6 + rand() * 0.8),
        rot: rand() * TAU,
        spin: (rand() - 0.5) * 6,
        color: o.colors
          ? o.colors[Math.floor(rand() * o.colors.length)]!
          : WHITE,
        grav: o.grav ?? -1.2,
        drag: o.drag || 1.6,
        flutter: o.flutter || 0,
      });
    }
  }

  update(dt: number): void {
    const live = this.sprites;
    for (let i = live.length - 1; i >= 0; i--)
      if (live[i]!.age >= live[i]!.life) live.splice(i, 1);
    live.forEach((s, n) => {
      this.advance(s, dt);
      this.write(s, n);
    });
    const geo = this.points.geometry;
    geo.setDrawRange(0, live.length);
    for (const name of ["position", "aSize", "aAlpha", "aRot", "aCol"])
      geo.attributes[name]!.needsUpdate = true;
  }

  private advance(s: Sprite, dt: number): void {
    s.age += dt;
    s.v.y += s.grav * dt;
    s.v.multiplyScalar(Math.exp(-s.drag * dt));
    if (s.flutter) {
      s.v.x += Math.sin(s.age * 5 + s.rot) * s.flutter * dt;
      s.v.z += Math.cos(s.age * 4 + s.rot) * s.flutter * dt;
    }
    s.p.addScaledVector(s.v, dt);
    s.rot += s.spin * dt;
  }

  /** Copy a sprite into slot `n` of the GPU buffers. */
  private write(s: Sprite, n: number): void {
    const t = s.age / s.life;
    this.position[n * 3] = s.p.x;
    this.position[n * 3 + 1] = s.p.y;
    this.position[n * 3 + 2] = s.p.z;
    this.size[n] = s.size * (this.additive ? 1 - t * 0.6 : 1);
    this.alpha[n] = Math.min(1, (1 - t) * 2.2) * Math.min(1, s.age * 10);
    this.rotation[n] = s.rot;
    this.color[n * 3] = s.color.r;
    this.color[n * 3 + 1] = s.color.g;
    this.color[n * 3 + 2] = s.color.b;
  }
}

export class Bursts {
  private readonly layers: Record<BurstLayer, Layer>;

  constructor(scene: THREE.Scene) {
    this.layers = {
      sparkle: new Layer(scene, texSparkle(), true),
      leaf: new Layer(scene, texLeafSprite(), false),
      petal: new Layer(scene, texPetal(), false),
    };
  }

  emit(layer: BurstLayer, origin: THREE.Vector3, options: BurstOptions): void {
    this.layers[layer].emit(origin, options);
  }

  update(dt: number): void {
    for (const layer of Object.values(this.layers)) layer.update(dt);
  }

  setPointScale(scale: number): void {
    for (const layer of Object.values(this.layers))
      layer.uniforms.uScale.value = scale;
  }
}
