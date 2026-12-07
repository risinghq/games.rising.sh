import * as THREE from "three";
import { PI } from "../core/shared.js";
import { SU } from "../core/materials/pattern-ids-uniforms.js";
import { GLSL_NOISE } from "../core/materials/glsl-noise.js";
import { WATER_Y } from "../core/physics.js";
import { HC } from "../core/terrain/height-cache.js";
import { scene } from "../registry/scene.js";
import { heightTex } from "./terrain.js";

// ---- water ------------------------------------------------------------------
export const waterU = { uSky: { value: new THREE.Color(0x9cc4e4) } };
export function makeWater(flatDepth: number, ug = false) {
  const m = new THREE.MeshStandardMaterial({
    color: 0x2a6f7d,
    roughness: 0.1,
    metalness: 0,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = SU.uTime;
    sh.uniforms.uSky = waterU.uSky;
    sh.uniforms.uHeight = { value: heightTex };
    sh.uniforms.uSurfY = SU.uSurfY;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWp; uniform float uTime; uniform vec3 uSky; uniform sampler2D uHeight; uniform float uSurfY;
${GLSL_NOISE}
float wv(vec2 p, float t){ return vn2(p + vec2(t * 0.35, t * 0.2)) * 0.6 + vn2(p * 2.3 - vec2(t * 0.5, -t * 0.3)) * 0.4; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
${ug ? "" : "if (vWp.y > uSurfY) discard;"}
float depth = ${flatDepth ? flatDepth.toFixed(2) : `clamp(${WATER_Y.toFixed(2)} - (texture2D(uHeight, (vWp.xz - vec2(${HC.x0.toFixed(1)}, ${HC.z0.toFixed(1)})) / vec2(${(HC.x1 - HC.x0).toFixed(1)}, ${(HC.z1 - HC.z0).toFixed(1)})).r * 4.0 - 3.0), 0.0, 3.0)`};
diffuseColor.rgb = mix(vec3(0.17, 0.42, 0.38), vec3(0.03, 0.13, 0.17), smoothstep(0.0, 1.3, depth));
float foam = (1.0 - smoothstep(0.0, 0.16, depth)) * (0.55 + 0.45 * vn2(vWp.xz * 3.0 + uTime * 0.5));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.9), foam * 0.75);
diffuseColor.a = clamp(mix(0.42, 0.93, smoothstep(0.0, 0.9, depth)) + foam * 0.3, 0.0, 1.0);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{ vec2 p = vWp.xz * 0.7; float e = 0.06; float h0 = wv(p, uTime), hx = wv(p + vec2(e, 0.0), uTime), hz = wv(p + vec2(0.0, e), uTime);
  vec3 nW = normalize(vec3(-(hx - h0) / e * 0.28, 1.0, -(hz - h0) / e * 0.28));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += uSky * fr * 0.55; }`,
      );
  };
  m.customProgramCacheKey = () => "water" + (flatDepth || 0) + (ug ? "u" : "");
  return m;
}
export function buildWater() {
  const g = new THREE.PlaneGeometry(HC.x1 - HC.x0, HC.z1 - HC.z0, 1, 1);
  g.rotateX(-PI / 2);
  g.translate((HC.x0 + HC.x1) / 2, 0, (HC.z0 + HC.z1) / 2);
  const m = new THREE.Mesh(g, makeWater(0));
  m.position.y = WATER_Y;
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
}
