import * as THREE from "three";
import { V3 } from "../util.js";
import type { MoodValues } from "./mood.js";

const VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAGMENT = `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uBot; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uCloudCol;
uniform float uClouds; uniform float uStars; uniform float uTime; uniform float uMoon; uniform float uGlow;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col;
  if (h > 0.0) {
    col = mix(uHor, uMid, pow(clamp(h / 0.2, 0.0, 1.0), 0.8));
    col = mix(col, uTop, smoothstep(0.12, 0.65, h));
  } else {
    col = mix(uHor, uBot, clamp(-h * 5.0, 0.0, 1.0));
  }
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 5.0) * 0.32 + pow(sd, 40.0) * 0.45) * uGlow;
  if (uClouds > 0.0 && h > -0.03) {
    vec2 uv = d.xz / (h + 0.16);
    float n = fbm(vec3(uv * 1.15 + vec2(uTime * 0.006, uTime * 0.002), uTime * 0.003));
    float c = smoothstep(0.62 - uClouds * 0.28, 0.9, n) * smoothstep(-0.03, 0.2, h);
    vec3 cc = mix(uCloudCol, uSunCol * 1.15, pow(sd, 3.0) * 0.55 * uGlow);
    col = mix(col, cc, c * 0.82);
  }
  float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  float disc = 1.0 - smoothstep(mix(0.024, 0.016, uMoon), mix(0.027, 0.019, uMoon), ang);
  vec3 discCol = mix(uSunCol * 1.8 + 0.25, vec3(0.92, 0.95, 1.0) * 1.3, uMoon);
  col = mix(col, discCol, disc);
  if (uStars > 0.0 && h > 0.0) {
    vec3 sp = floor(d * 520.0);
    float s = hash(sp);
    float st = step(0.9982, s) * smoothstep(0.02, 0.35, h) * (0.55 + 0.45 * sin(uTime * 1.7 + s * 300.0));
    col += vec3(st) * uStars * 1.4;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const color = () => ({ value: new THREE.Color() });

/** A dome around the scene, painted by the shader from these uniforms. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly u = {
    uTop: color(),
    uMid: color(),
    uHor: color(),
    uBot: color(),
    uSunDir: { value: new V3(0, 1, 0) },
    uSunCol: color(),
    uCloudCol: color(),
    uClouds: { value: 0.3 },
    uStars: { value: 0 },
    uTime: { value: 0 },
    uMoon: { value: 0 },
    uGlow: { value: 1 },
  };

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(450, 40, 24),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(time: number, m: MoodValues): void {
    const u = this.u;
    u.uTime.value = time;
    u.uTop.value.copy(m.top);
    u.uMid.value.copy(m.mid);
    u.uHor.value.copy(m.hor);
    u.uBot.value.copy(m.bot);
    u.uCloudCol.value.copy(m.cloud);
    u.uClouds.value = m.clouds;
    u.uSunCol.value.copy(m.sunCol);
    u.uSunDir.value.copy(m.sunDir);
    u.uStars.value = m.stars;
    u.uMoon.value = m.moon;
    u.uGlow.value = m.glow;
  }
}
