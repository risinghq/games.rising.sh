// GLSL for every surface pattern; pattern(k, ...) is selected by the per-vertex pattern id.
export const GLSL_PATTERNS = /* glsl */`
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

