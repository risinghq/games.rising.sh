// Rewrites three.js's standard shader chunks: wind sway, pattern shading, reveal, layer slicing.
import type * as THREE from "three";
import { SU } from "./pattern_ids_uniforms.js";
import { GLSL_NOISE } from "./glsl_noise.js";
import { GLSL_PATTERNS } from "./glsl_patterns.js";
import type { CoreWorldMaterial } from "./world_material.js";

export function worldMatCompile(
  sh: THREE.WebGLProgramParametersWithUniforms,
  m: CoreWorldMaterial,
): void {
  Object.assign(sh.uniforms, SU);
  sh.uniforms.uLayerK = m.userData.layer;
  const pre = m.userData.ug ? "#define EW_UG\n" : "";
  sh.vertexShader =
    pre +
    sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec4 pd;
#ifdef EW_UG
attribute vec4 ud; varying vec4 vUd;
#endif
flat varying vec4 vPd; varying vec2 vPUv; varying vec3 vWPos;
uniform float uTime; uniform float uWind;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vPd = pd; vPUv = uv;
#ifdef EW_UG
vUd = ud;
#endif
{
#ifdef USE_INSTANCING
  vec4 wq = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
#else
  vec4 wq = modelMatrix * vec4(transformed, 1.0);
#endif
  if (pd.y > 0.0) {
    float ph = wq.x * 0.37 + wq.z * 0.23;
    float s = pd.y * uWind;
    transformed.x += (sin(uTime * 1.7 + ph) * 0.65 + sin(uTime * 3.9 + ph * 2.3) * 0.25) * 0.06 * s;
    transformed.z += cos(uTime * 1.3 + ph * 1.37) * 0.05 * s;
  }
  vWPos = wq.xyz;
}`,
      );
  sh.fragmentShader =
    pre +
    sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
flat varying vec4 vPd; varying vec2 vPUv; varying vec3 vWPos;
uniform float uTime; uniform float uNight; uniform vec2 uOccC; uniform float uOccR; uniform vec3 uOccP; uniform vec2 uOccDir; uniform float uOccOn;
uniform float uSurfY; uniform float uLayerK; uniform vec4 uRev;
#ifdef EW_UG
varying vec4 vUd;
uniform float uUgTop; uniform float uCutK; uniform vec2 uCamDir; uniform float uNearCut; uniform float uFullCut; uniform vec3 uSectCol;
#endif
${GLSL_NOISE}
${GLSL_PATTERNS}
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer4(vec2 p){ ivec2 q = ivec2(mod(p, 4.0)); return (BAYER[q.x + q.y * 4] + 0.5) / 16.0; }
vec3 pnArb(vec3 sp, vec3 sn, vec2 dh, float fd){
  vec3 sx = normalize(dFdx(sp)); vec3 sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn); vec3 r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * sn - g);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (uLayerK > 0.5 && vWPos.y > uSurfY) discard;
#ifdef EW_UG
if (vWPos.y > uUgTop) discard;
if (vUd.w > 0.5 && uCutK > 0.001) {
  float facing = dot(vUd.yz, uCamDir);
  if (vWPos.y > vUd.x + mix(uFullCut, uNearCut, smoothstep(0.08, 0.3, facing) * uCutK)) discard;
}
#endif
float patH = 0.0;
vec2 pfw = fwidth(vPUv);
float revGlow = 0.0;
{
  int pk = int(vPd.x + 0.5);
  if (pk >= 100) {
    float rd = length(vWPos.xz - uRev.xy);
    float rk = (1.0 - smoothstep(uRev.z - 2.0, uRev.z, rd)) * uRev.w;
    float vis = pk >= 200 ? 1.0 - rk : rk;
    if (vis < bayer4(gl_FragCoord.xy) * 0.98 + 0.01) discard;
    revGlow = pk >= 200 ? 0.0 : (1.0 - vis * 0.6);
    pk -= pk >= 200 ? 200 : 100;
  }
  vec3 pc = diffuseColor.rgb;
  if (pk > 0) patH = pattern(pk, vPUv, vWPos, pfw, pc);
  diffuseColor.rgb = pc;
  diffuseColor.a = clamp(diffuseColor.a * patA, 0.0, 1.0);
  if (vPd.z > 0.5 && uOccOn > 0.001) {
    vec2 dd = (gl_FragCoord.xy - uOccC) / uOccR;
    float rr = length(dd);
    if (rr < 1.0 && dot(vWPos.xz - uOccP.xz, uOccDir) > 0.35 && vWPos.y > uOccP.y + 0.25) {
      float keep = mix(1.0, smoothstep(0.45, 1.0, rr), uOccOn);
      if (keep < bayer4(gl_FragCoord.xy)) discard;
    }
  }
}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + patR, 0.04, 1.0);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{ vec2 dH = vec2(dFdx(patH), dFdy(patH)) * 0.55; if (dot(dH, dH) > 1e-9) normal = pnArb(-vViewPosition, normal, dH, faceDirection); }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{ float em = max(vPd.w, 0.0) + max(-vPd.w, 0.0) * uNight; totalEmissiveRadiance += diffuseColor.rgb * em; }
totalEmissiveRadiance += vec3(0.45, 0.7, 1.0) * revGlow * 0.8;
float emberK = 0.0;   // glowing rim just under the slice plane, on steep faces only
if (uSurfY < 9999.0 && uLayerK > 0.5) {
  vec3 gn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  emberK = 0.8 * (1.0 - smoothstep(0.0, 0.3, uSurfY - vWPos.y)) * (1.0 - smoothstep(0.55, 0.85, abs(gn.y)));
}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.15, 0.33, 0.06), emberK);
#ifdef EW_UG
if (!gl_FrontFacing) gl_FragColor = vec4(uSectCol, 1.0);
#endif`,
      );
}
