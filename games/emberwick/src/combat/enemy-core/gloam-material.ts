import * as THREE from "three";
import { rnd } from "../../core/shared.js";

const GLOAM_CORE_COLOR = 0x07040c;
const GLOAM_RIM_COLOR = 0x7a52d8;
const GLOAM_SEED_RANGE = 10;

const GLOAM_VS = `uniform float uT; uniform float uSeed; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec3 p = position; float w = sin(p.y * 7.0 + uT * 4.0 + uSeed) * 0.07 + sin(p.x * 6.0 - uT * 3.1 + uSeed * 2.0) * 0.06 + sin(p.z * 5.0 + uT * 2.3) * 0.05;
  p += normal * w; vY = position.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;

const GLOAM_FS = `uniform vec3 uCore; uniform vec3 uRim; uniform float uHit; uniform float uFade; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.0);
  vec3 c = mix(uCore, uRim, f) + uHit * vec3(1.6, 1.4, 1.1);
  gl_FragColor = vec4(c, (0.82 + f * 0.18) * uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface GloamUniforms {
  uT: THREE.IUniform<number>;
  uSeed: THREE.IUniform<number>;
  uCore: THREE.IUniform<THREE.Color>;
  uRim: THREE.IUniform<THREE.Color>;
  uHit: THREE.IUniform<number>;
  uFade: THREE.IUniform<number>;
}
export type GloamMaterial = THREE.ShaderMaterial & { uniforms: GloamUniforms };

export function gloamMaterial(
  core = GLOAM_CORE_COLOR,
  rim = GLOAM_RIM_COLOR,
): GloamMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uSeed: { value: rnd(0, GLOAM_SEED_RANGE) },
      uCore: { value: new THREE.Color(core) },
      uRim: { value: new THREE.Color(rim) },
      uHit: { value: 0 },
      uFade: { value: 1 },
    },
    vertexShader: GLOAM_VS,
    fragmentShader: GLOAM_FS,
    transparent: true,
    depthWrite: true,
  }) as GloamMaterial;
}
