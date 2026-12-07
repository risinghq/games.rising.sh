import * as THREE from "three";
import { IS_TOUCH, V3 } from "../core/shared.js";
import { SU } from "../core/materials/pattern-ids-uniforms.js";
import { GLSL_NOISE } from "../core/materials/glsl-noise.js";
import { scene } from "../registry/scene.js";

// ---- lights ----------------------------------------------------------------
export const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1536 : 2048, IS_TOUCH ? 1536 : 2048);
export const SHADOW_HALF = 26;
Object.assign(sun.shadow.camera, {
  left: -SHADOW_HALF,
  right: SHADOW_HALF,
  top: SHADOW_HALF,
  bottom: -SHADOW_HALF,
  near: 1,
  far: 160,
});
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
export const hemi = new THREE.HemisphereLight(0xbcd4ee, 0x5b4a32, 1.1);
scene.add(hemi);
const LIGHT_POOL = 7;
export const pool: THREE.PointLight[] = [];
for (let i = 0; i < LIGHT_POOL; i++) {
  const l = new THREE.PointLight(0xffaa55, 0, 8, 2);
  l.userData = { em: null, k: 0 };
  scene.add(l);
  pool.push(l);
}

// ---- sky dome --------------------------------------------------------------
export const skyU = {
  uTop: { value: new THREE.Color(0x5b8fd0) },
  uHor: { value: new THREE.Color(0xcfe0ee) },
  uBot: { value: new THREE.Color(0x6a7a6a) },
  uSunDir: { value: new V3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(0xfff2d0) },
  uMoonDir: { value: new V3(0, 1, 0) },
  uNight: SU.uNight,
  uTime: SU.uTime,
};
export const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: skyU,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHor, uBot, uSunDir, uSunCol, uMoonDir; uniform float uNight, uTime;
  ${GLSL_NOISE}
  void main(){
    vec3 d = normalize(vDir); float h = d.y;
    vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
    c = mix(c, uBot, smoothstep(0.0, -0.25, h));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    c += uSunCol * (pow(sd, 900.0) * 8.0 + pow(sd, 10.0) * 0.28) * (1.0 - uNight);
    float md = max(dot(d, normalize(uMoonDir)), 0.0);
    c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9993, 0.9996, md) * 1.6 + pow(md, 40.0) * 0.12) * uNight;
    if (h > 0.0) {
      vec2 sp = vec2(atan(d.z, d.x) * 70.0, asin(h) * 90.0);
      vec2 id = floor(sp); float r = h12(id);
      float st = step(0.987, r) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5 - (h22(id) - 0.5) * 0.4));
      st *= 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
      c += vec3(st) * uNight * smoothstep(0.0, 0.25, h) * 1.4;
      float cl = fbm3(d.xz / (h + 0.25) * 2.2 + vec2(uTime * 0.004, 0.0));
      c = mix(c, mix(uHor * 1.08, vec3(0.08, 0.1, 0.16), uNight), smoothstep(0.55, 0.85, cl) * 0.5 * smoothstep(0.0, 0.3, h));
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  }),
);
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);
