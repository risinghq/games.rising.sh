// ============================================================================
//  Procedural surface shader — one MeshStandardMaterial program for the world.
//  Per-vertex attribute pd = (pattern id, wind sway, occluder flag, emissive)
// ============================================================================
const PAT = {
  NONE: 0, NOISE: 1, PLANK: 2, STONE: 3, COBBLE: 4, TILE: 5, SLATE: 6, THATCH: 7, GROUND: 8,
  BRICK: 9, BARK: 10, LEAF: 11, RUG: 12, BOOKS: 13, STAINED: 14, METAL: 15, STRAW: 16,
  LEAD: 17, STRIPE: 18, PLASTER: 19, ROCK: 20,
};

// shared uniforms (every world material points at the same objects)
const SU = {
  uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 },
  uOccC: { value: new THREE.Vector2(-9999, -9999) }, uOccR: { value: 120 },
  uOccP: { value: new V3() }, uOccDir: { value: new THREE.Vector2(0, 1) }, uOccOn: { value: 1 },
  // layers: the surface world can be sliced away from the top (uSurfY) when the party goes
  // underground; underground geometry is sliced above the player (uUgTop) and its walls on the
  // camera side are cut down low (uCutK) so tunnels read like a cutaway map
  uSurfY: { value: 1e5 }, uUgTop: { value: 1e5 }, uCutK: { value: 0 }, uCamDir: { value: new THREE.Vector2(-0.7, -0.7) },
  uNearCut: { value: 0.42 }, uFullCut: { value: 5.0 }, uSectCol: { value: new THREE.Color(0x3a3128) },
  // the Reveal spell: (x, z, radius, strength). Pattern ids 100+ are hidden until revealed,
  // 200+ are illusions that vanish while revealed
  uRev: { value: new THREE.Vector4(0, 0, 0, 0) },
};

const GLSL_NOISE = /* glsl */`
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vn2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm3(vec2 p){ float s = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { s += a * vn2(p); p = p * 2.07 + vec2(1.7, 9.2); a *= 0.5; } return s / 0.875; }
`;

const GLSL_PATTERNS = /* glsl */`
float patA = 1.0;
float patR = 0.0;
float gapm(float x, float w, float fw){ float d = 0.5 - abs(fract(x) - 0.5); float a = fw * 0.85 + 1e-4; return 1.0 - smoothstep(w - a, w + a, d); }
vec3 bookCol(float r){
  if (r < 0.16) return vec3(0.34, 0.05, 0.04);
  if (r < 0.32) return vec3(0.05, 0.18, 0.08);
  if (r < 0.48) return vec3(0.05, 0.08, 0.24);
  if (r < 0.62) return vec3(0.48, 0.3, 0.06);
  if (r < 0.78) return vec3(0.2, 0.1, 0.04);
  if (r < 0.9) return vec3(0.05, 0.22, 0.22);
  return vec3(0.4, 0.34, 0.24);
}
vec3 glassCol(float r){
  if (r < 0.2) return vec3(0.8, 0.06, 0.05);
  if (r < 0.4) return vec3(0.06, 0.16, 0.75);
  if (r < 0.6) return vec3(0.1, 0.58, 0.12);
  if (r < 0.8) return vec3(1.0, 0.62, 0.08);
  return vec3(0.48, 0.1, 0.62);
}
float pattern(int k, vec2 uv, vec3 wp, vec2 fw, inout vec3 c){
  if (k == 1) { float n = fbm3(uv * 2.5); c *= 0.9 + 0.2 * n; return n * 0.3; }
  if (k == 2) {
    float qy = uv.y / 0.24; float row = floor(qy);
    float qx = (uv.x + h12(vec2(row, 1.7)) * 9.0) / 2.4; float sg = floor(qx);
    float r1 = h12(vec2(row, sg) + 0.37);
    float gr = vn2(vec2(uv.x * 1.6 + r1 * 13.0, uv.y * 26.0));
    float m = max(gapm(qy, 0.045, fw.y / 0.24), gapm(qx, 0.008, fw.x / 2.4));
    c *= (0.74 + 0.36 * r1) * (0.86 + 0.24 * gr) * (1.0 - 0.6 * m);
    return (1.0 - m) * (0.8 + 0.2 * gr);
  }
  if (k == 3) {
    vec2 p = uv + (vec2(vn2(uv * 2.3), vn2(uv * 2.3 + 7.1)) - 0.5) * 0.06;
    float qy = p.y / 0.4; float row = floor(qy);
    float bl = 0.55 + 0.45 * h12(vec2(row, 3.1));
    float qx = (p.x + row * 0.37) / bl; float cc = floor(qx);
    float r = h12(vec2(row, cc) + 0.71);
    float m = max(gapm(qy, 0.06, fw.y / 0.4), gapm(qx, 0.024 / bl, fw.x / bl));
    float n = fbm3(uv * 5.0);
    c *= mix((0.72 + 0.42 * r) * (0.84 + 0.26 * n), 0.62, m);
    return (1.0 - m) * (0.7 + 0.3 * n);
  }
  if (k == 4) {
    vec2 p = uv * 2.4; vec2 i = floor(p); vec2 f = fract(p);
    float d1 = 8.0; float d2 = 8.0; vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) { for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)); vec2 o = h22(i + g) * 0.75 + 0.125; vec2 rr = g + o - f;
      float d = dot(rr, rr);
      if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) { d2 = d; }
    } }
    float e = sqrt(d2) - sqrt(d1);
    float a = (fw.x + fw.y) * 2.4;
    float m = 1.0 - smoothstep(0.05 - a, 0.12 + a, e);
    c *= (0.66 + 0.48 * h12(id)) * (1.0 - 0.55 * m);
    return smoothstep(0.0, 0.4, e);
  }
  if (k == 5) {
    vec2 q = vec2(uv.x / 0.27, uv.y / 0.3);
    float row = floor(q.y); float qx = q.x + mod(row, 2.0) * 0.5; float cx = floor(qx);
    vec2 f = vec2(fract(qx), fract(q.y));
    float barrel = sin(f.x * PI);
    float lip = smoothstep(0.0, 0.22, f.y);
    c *= (0.8 + 0.32 * h12(vec2(row, cx))) * (0.62 + 0.42 * barrel) * (0.55 + 0.45 * lip);
    return barrel * 0.6 + lip * 0.5;
  }
  if (k == 6) {
    vec2 q = vec2(uv.x / 0.38, uv.y / 0.26);
    float row = floor(q.y); float qx = q.x + h12(vec2(row, 0.3)); float cx = floor(qx);
    float r = h12(vec2(row, cx) + 0.4); float fy = fract(q.y);
    float m = gapm(qx, 0.03, fw.x / 0.38);
    float lip = smoothstep(0.0, 0.25, fy);
    c *= (0.78 + 0.34 * r) * (0.6 + 0.4 * lip) * (1.0 - 0.5 * m);
    return lip * (1.0 - m);
  }
  if (k == 7) {
    float n = vn2(vec2(uv.x * 10.0, uv.y * 1.5)) * 0.6 + vn2(vec2(uv.x * 27.0, uv.y * 3.0)) * 0.4;
    float band = smoothstep(0.0, 0.3, fract(uv.y / 0.5));
    c *= (0.72 + 0.42 * n) * (0.68 + 0.32 * band);
    return n * 0.7 + band * 0.4;
  }
  if (k == 8) {
    float n = fbm3(wp.xz * 0.3); float n2 = vn2(wp.xz * 2.7); float n3 = vn2(wp.xz * 11.0);
    c *= (0.84 + 0.3 * n) * (0.9 + 0.12 * n2) * (0.94 + 0.1 * n3);
    return n2 * 0.35 + n3 * 0.25;
  }
  if (k == 9) {
    float qy = uv.y / 0.14; float row = floor(qy);
    float qx = uv.x / 0.3 + mod(row, 2.0) * 0.5; float cx = floor(qx);
    float r = h12(vec2(row, cx) + 0.13);
    float m = max(gapm(qy, 0.09, fw.y / 0.14), gapm(qx, 0.04, fw.x / 0.3));
    c = mix(c * (0.75 + 0.38 * r), vec3(0.5, 0.46, 0.4), m);
    return 1.0 - m;
  }
  if (k == 10) {
    float n = vn2(vec2(uv.x * 9.0, uv.y * 0.9)); float n2 = vn2(vec2(uv.x * 25.0, uv.y * 2.0));
    c *= 0.68 + 0.36 * n + 0.16 * n2; return n * 0.8 + n2 * 0.2;
  }
  if (k == 11) {
    float n = fbm3(wp.xz * 1.5 + wp.y * 1.1); float n2 = vn2(wp.xz * 5.0 + wp.y * 4.0);
    c *= 0.6 + 0.55 * n + 0.18 * n2; return n2 * 0.8;
  }
  if (k == 12) {
    float b = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float border = step(b, 0.1) - step(b, 0.065);
    float edge = step(b, 0.035);
    vec2 d = abs(fract(uv * vec2(4.0, 3.0)) - 0.5);
    float dia = (step(d.x + d.y, 0.34) - step(d.x + d.y, 0.2)) * step(0.13, b);
    c = mix(c, c * 0.42, max(edge, dia));
    c = mix(c, vec3(0.62, 0.42, 0.12), border);
    c *= 0.9 + 0.16 * vn2(uv * 90.0);
    return max(edge, dia) * 0.3;
  }
  if (k == 13) {
    float qx = uv.x / 0.075; float i = floor(qx);
    float r = h12(vec2(i, 2.3)); float top = 0.19 + 0.11 * h12(vec2(i, 5.1));
    float sp = step(uv.y, top) * (1.0 - gapm(qx, 0.05, fw.x / 0.075));
    vec3 bc = bookCol(r) * (0.8 + 0.4 * h12(vec2(i, 9.7)));
    float band = step(abs(uv.y - (top - 0.04)), 0.008);
    bc = mix(bc, vec3(0.6, 0.45, 0.12), band);
    c = mix(vec3(0.04, 0.03, 0.02), bc, sp);
    return sp;
  }
  if (k == 14) {
    vec2 q = uv * vec2(3.0, 7.0); vec2 i = floor(q);
    float lead = max(gapm(q.x, 0.07, fw.x * 3.0), gapm(q.y, 0.07, fw.y * 7.0));
    c = mix(glassCol(h12(i + 0.5)), vec3(0.03), lead);
    patA = mix(1.0, 2.5, lead); patR = -0.5;
    return 1.0 - lead;
  }
  if (k == 15) { float n = vn2(uv * vec2(30.0, 3.0)); c *= 0.85 + 0.25 * n; patR = -0.45; return n * 0.15; }
  if (k == 16) {
    float n = vn2(vec2(uv.x * 14.0, uv.y * 2.5)) * 0.6 + vn2(vec2(uv.x * 40.0, uv.y * 6.0)) * 0.4;
    c *= 0.72 + 0.48 * n; return n;
  }
  if (k == 17) {
    float a1 = (uv.x + uv.y) / 0.17; float a2 = (uv.x - uv.y) / 0.17; float f2 = (fw.x + fw.y) / 0.17;
    float lead = max(gapm(a1, 0.05, f2), gapm(a2, 0.05, f2));
    c = mix(c, vec3(0.05), lead); patA = mix(1.0, 3.0, lead); patR = -0.6;
    return 1.0 - lead;
  }
  if (k == 18) {
    float s = step(0.5, fract(uv.x / 0.7));
    c = mix(c, vec3(0.9, 0.85, 0.75), s); c *= 0.93 + 0.12 * vn2(uv * 20.0); return 0.0;
  }
  if (k == 19) {
    float n = fbm3(uv * 1.7); float n2 = vn2(uv * 13.0);
    c *= 0.9 + 0.14 * n + 0.05 * n2; return n2 * 0.25 + n * 0.2;
  }
  if (k == 20) {
    // fractured rock: layered blocks split by dark joints, mottled by weathering
    vec2 p = vec2(uv.x * 0.9, uv.y * 1.7) + vec2(0.0, fbm3(uv * 0.45 + 2.0) * 0.9);
    vec2 i = floor(p); vec2 f = fract(p);
    float d1 = 8.0; float d2 = 8.0; vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) { for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)); vec2 o = h22(i + g) * 0.8 + 0.1; vec2 rr = g + o - f;
      float d = dot(rr, rr);
      if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) { d2 = d; }
    } }
    float e = sqrt(d2) - sqrt(d1);
    float a = (fw.x + fw.y) * 1.6;
    float m = 1.0 - smoothstep(0.015 - a, 0.07 + a, e);
    float n = fbm3(uv * 1.9 + 5.0);
    c *= (0.76 + 0.34 * h12(id)) * (0.84 + 0.26 * n) * (1.0 - 0.5 * m);
    return smoothstep(0.0, 0.3, e) * 0.7 + n * 0.3;
  }
  return 0.0;
}
`;

function worldMatCompile(sh: THREE.WebGLProgramParametersWithUniforms, m: CoreWorldMaterial): void {
  Object.assign(sh.uniforms, SU);
  sh.uniforms.uLayerK = m.userData.layer;
  const pre = m.userData.ug ? '#define EW_UG\n' : '';
  sh.vertexShader = pre + sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec4 pd;
#ifdef EW_UG
attribute vec4 ud; varying vec4 vUd;
#endif
flat varying vec4 vPd; varying vec2 vPUv; varying vec3 vWPos;
uniform float uTime; uniform float uWind;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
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
}`);
  sh.fragmentShader = pre + sh.fragmentShader
    .replace('#include <common>', `#include <common>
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
}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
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
}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + patR, 0.04, 1.0);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 dH = vec2(dFdx(patH), dFdy(patH)) * 0.55; if (dot(dH, dH) > 1e-9) normal = pnArb(-vViewPosition, normal, dH, faceDirection); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float em = max(vPd.w, 0.0) + max(-vPd.w, 0.0) * uNight; totalEmissiveRadiance += diffuseColor.rgb * em; }
totalEmissiveRadiance += vec3(0.45, 0.7, 1.0) * revGlow * 0.8;
float emberK = 0.0;   // glowing rim just under the slice plane, on steep faces only
if (uSurfY < 9999.0 && uLayerK > 0.5) {
  vec3 gn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  emberK = 0.8 * (1.0 - smoothstep(0.0, 0.3, uSurfY - vWPos.y)) * (1.0 - smoothstep(0.55, 0.85, abs(gn.y)));
}`)
    .replace('#include <opaque_fragment>', `#include <opaque_fragment>
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.15, 0.33, 0.06), emberK);
#ifdef EW_UG
if (!gl_FrontFacing) gl_FragColor = vec4(uSectCol, 1.0);
#endif`);
}

interface CoreWorldMatOpts {
  rough?: number; metal?: number; transparent?: boolean; opacity?: number; depthWrite?: boolean;
  ug?: boolean; side?: THREE.Side; layer?: number;
}
interface CoreWorldMatData { layer: { value: number }; ug: boolean; baseOpacity: number; baseTransparent: boolean }
type CoreWorldMaterial = THREE.MeshStandardMaterial & { userData: CoreWorldMatData };

function worldMat(o: CoreWorldMatOpts = {}): CoreWorldMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: o.rough ?? 0.86, metalness: o.metal ?? 0,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, depthWrite: o.depthWrite ?? true,
    side: o.ug ? THREE.DoubleSide : (o.side ?? THREE.FrontSide),
  });
  const userData: CoreWorldMatData = {
    layer: { value: o.layer ?? (o.ug ? 0 : 1) },   // 1: surface (sliced away when underground)
    ug: !!o.ug, baseOpacity: mat.opacity, baseTransparent: mat.transparent,
  };
  const m: CoreWorldMaterial = Object.assign(mat, { userData });
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (sh) => worldMatCompile(sh, m);
  m.customProgramCacheKey = () => (o.ug ? 'emberwick-ug-2' : 'emberwick-world-2');
  return m;
}
