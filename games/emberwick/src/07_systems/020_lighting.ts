// ---- glow sprites at light emitters --------------------------------------------
let GLOW: ActorGlow | null = null;
function initGlows() {   // run again whenever custom areas add or take away lights
  if (GLOW && GLOW.pts) { scene.remove(GLOW.pts); GLOW.pts.geometry.dispose(); }
  const list = emitters.filter((e) => e.glow > 0);
  const n = list.length;
  const pos = new Float32Array(n * 3), colA = new Float32Array(n * 4), size = new Float32Array(n), shape = new Float32Array(n * 2);
  list.forEach((e, i) => { pos.set([e.p.x, e.p.y, e.p.z], i * 3); size[i] = e.glow * 1.6; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('pcol', new THREE.BufferAttribute(colA, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('psize', new THREE.BufferAttribute(size, 1)); g.setAttribute('pshape', new THREE.BufferAttribute(shape, 2));
  const m = (GLOW && GLOW.mat) || new THREE.ShaderMaterial({ uniforms: PUni, vertexShader: P_VS, fragmentShader: P_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
  scene.add(pts);
  GLOW = { list, colA, attr: g.attributes.pcol, pos, posAttr: g.attributes.position, pts, mat: m };
}
function updateGlows(t: number) {
  if (!GLOW) return;
  const N = SU.uNight.value, c = GLOW.colA;
  GLOW.list.forEach((e, i) => {
    let a = e.night ? N : e.day ? (1 - N) * 0.5 : e.ug ? 0.85 : (e.b ? 0.35 + 0.65 * N : 0.4 + 0.6 * N);
    if (e.grp) a *= e.grp.fade < 0.5 ? 0 : e.grp.fade;
    if (e !== ORB.e && (e.ug ? !UG.ugShown : (UG.surfHidden || UG.dir > 0))) a = 0;
    if (e.b && CUT.b === e.b && e.f > CUT.f && CUT.enabled) a = 0;
    const fl = 1 - e.flick * 0.6 * (0.5 + 0.5 * Math.sin(t * 9 + e.seed) * Math.sin(t * 5.3 + e.seed * 2));
    if (e.dynamic) { GLOW!.pos[i * 3] = e.p.x; GLOW!.pos[i * 3 + 1] = e.p.y; GLOW!.pos[i * 3 + 2] = e.p.z; GLOW!.posAttr.needsUpdate = true; }
    c[i * 4] = e.color.r; c[i * 4 + 1] = e.color.g; c[i * 4 + 2] = e.color.b; c[i * 4 + 3] = a * 0.55 * fl * e.on * (1 - DARK.k);
  });
  GLOW.attr.needsUpdate = true;
}

// ---- light pool -------------------------------------------------------------------
let NIGHT = 0;
const ORB: { e: CoreEmitter } = { e: null! };
function updateLights(dt: number, t: number) {
  const ugz = UG.zone, inside = !ugz && CUT.enabled ? CUT.b : null, fl = CUT.f;
  const peekZ = !ugz && UG.peek ? (CUT.b === V.inn ? 'cellar' : CUT.b === V.tower ? 'vault' : null) : null;
  const fx = EDITOR.active ? CAM.tgt.x : player.x, fz = EDITOR.active ? CAM.tgt.z : player.z, fy = EDITOR.active ? CAM.tgt.y : player.y;
  const cand: [number, CoreEmitter][] = [];
  for (const e of emitters) {
    if (e.int <= 0 || !e.on) continue;
    const nk = e.night ? NIGHT : e.day ? 1 - NIGHT : 1;
    if (nk < 0.03) continue;
    let pen = 0;
    if (e === ORB.e) { /* the staff orb goes everywhere the party goes */ }
    else if (ugz) { if (!e.ug) continue; }
    else if (e.ug) { if (e.zone !== peekZ) continue; pen = 5; }
    else if (inside) { if (e.b !== inside || e.f !== fl) continue; }
    else if (e.b && !e.b.s.openAir) continue;
    const d = Math.hypot(e.p.x - fx, e.p.z - fz) + Math.abs(e.p.y - fy) * (ugz ? 1.2 : 0.5) + pen;
    if (d > 34) continue;
    cand.push([d - e.prio * 3, e]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  const want = new Set(cand.slice(0, pool.length).map((c) => c[1]));
  for (const l of pool) if (l.userData.em && !want.has(l.userData.em)) l.userData.em = null;
  for (const e of want) {
    if (pool.some((l: THREE.PointLight) => l.userData.em === e)) continue;
    const free = pool.find((l: THREE.PointLight) => !l.userData.em);
    if (free) { free.userData.em = e; free.intensity = 0; }
  }
  for (const l of pool) {
    const e = l.userData.em;
    if (!e) { l.intensity = dampf(l.intensity, 0, 10, dt); continue; }
    const nk = e.night ? NIGHT : e.day ? 1 - NIGHT : 1;
    const flick = 1 - e.flick * (0.5 + 0.5 * Math.sin(t * 11 + e.seed) * Math.sin(t * 6.7 + e.seed * 3));
    let target = e.int * nk * flick * (1 - DARK.k);
    if (!e.b && !e.ug && !inside && e !== ORB.e) target *= 0.5 + NIGHT * 0.5;
    if (e.ug) target *= 1.7;   // the dark down there needs lamps to carry
    l.position.copy(e.p); l.color.copy(e.color); l.distance = e.range * (e.ug ? 1.25 : 1);
    l.intensity = dampf(l.intensity, target, 9, dt);
  }
}

// ---- day / night ---------------------------------------------------------------------
const TIME = { h: 17.25, rate: 1 / 40, paused: false };
const TKEYS: ActorTimeKey[] = [
  { h: 0.0, sun: 0x9db4ff, si: 0.95, sky: 0x34467a, gnd: 0x1c1a22, hi: 1.05, fog: 0x121a2c, top: 0x060b1c, hor: 0x1c2a4c, ex: 1.42, n: 1 },
  { h: 5.0, sun: 0x9db4ff, si: 0.9, sky: 0x34467a, gnd: 0x1c1a22, hi: 1.05, fog: 0x161e34, top: 0x0a1226, hor: 0x2a3456, ex: 1.36, n: 1 },
  { h: 6.0, sun: 0xffa070, si: 1.2, sky: 0x9a98c8, gnd: 0x463830, hi: 1.0, fog: 0xc8a4a4, top: 0x4a5a9a, hor: 0xf0a888, ex: 1.12, n: 0.5 },
  { h: 7.5, sun: 0xffd8ac, si: 2.4, sky: 0xbfd2ee, gnd: 0x66553a, hi: 1.15, fog: 0xd8dce0, top: 0x6a98d8, hor: 0xe8d8c8, ex: 1.0, n: 0 },
  { h: 12.0, sun: 0xfff4e4, si: 3.0, sky: 0xc4daf2, gnd: 0x66553a, hi: 1.25, fog: 0xcfdbe6, top: 0x5a8fd6, hor: 0xcfe0ee, ex: 0.95, n: 0 },
  { h: 16.5, sun: 0xffc98a, si: 2.8, sky: 0xcad0e0, gnd: 0x705638, hi: 1.2, fog: 0xe6d0b4, top: 0x6a90cc, hor: 0xf2d6b0, ex: 1.0, n: 0 },
  { h: 18.2, sun: 0xff9050, si: 2.1, sky: 0xb0a0c8, gnd: 0x5a4030, hi: 1.1, fog: 0xd89a80, top: 0x4a5a9a, hor: 0xff9a70, ex: 1.1, n: 0.3 },
  { h: 19.3, sun: 0xb098e0, si: 0.9, sky: 0x58588a, gnd: 0x2a2026, hi: 0.95, fog: 0x3a3456, top: 0x1a2050, hor: 0x7a5a7a, ex: 1.3, n: 0.82 },
  { h: 21.0, sun: 0x9db4ff, si: 0.95, sky: 0x34467a, gnd: 0x1c1a22, hi: 1.05, fog: 0x121a2c, top: 0x060b1c, hor: 0x1c2a4c, ex: 1.42, n: 1 },
  { h: 24.0, sun: 0x9db4ff, si: 0.95, sky: 0x34467a, gnd: 0x1c1a22, hi: 1.05, fog: 0x121a2c, top: 0x060b1c, hor: 0x1c2a4c, ex: 1.42, n: 1 },
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const SUNDIR: THREE.Vector3 = new V3(), INTERIOR_EX = { v: 0 };
function lerpKey(name: 'sun' | 'sky' | 'gnd' | 'fog' | 'top' | 'hor', h: number): THREE.Color;
function lerpKey(name: 'h' | 'si' | 'hi' | 'ex' | 'n', h: number): number;
function lerpKey(name: keyof ActorTimeKey, h: number): number | THREE.Color {
  let i = 0;
  while (i < TKEYS.length - 2 && TKEYS[i + 1].h <= h) i++;
  const a = TKEYS[i], b = TKEYS[i + 1], t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  const s = t * t * (3 - 2 * t);
  if (typeof a[name] === 'number' && name !== 'sun' && !['sky', 'gnd', 'fog', 'top', 'hor'].includes(name)) return lerp(a[name], b[name], s);
  return _c1.set(a[name]).lerp(_c2.set(b[name]), s).clone();
}
function applyTime(dt: number) {
  const h = TIME.h;
  NIGHT = lerpKey('n', h);
  SU.uNight.value = NIGHT;
  const day = h >= 5.6 && h <= 18.9;
  let th, dir;
  if (day) { th = (h - 5.6) / 13.3 * PI; dir = SUNDIR.set(Math.cos(th), Math.max(0.16, Math.sin(th) * 0.95), Math.sin(th) * 0.5 + 0.2); }
  else { const hh = h < 12 ? h + 24 : h; th = (hh - 18.9) / 10.7 * PI; dir = SUNDIR.set(-Math.cos(th) * 0.8, Math.max(0.25, Math.sin(th) * 0.9), 0.35); }
  dir.normalize();
  sun.color.copy(lerpKey('sun', h));
  sun.intensity = lerpKey('si', h);
  hemi.color.copy(lerpKey('sky', h)); hemi.groundColor.copy(lerpKey('gnd', h)); hemi.intensity = lerpKey('hi', h);
  SCENE_FOG.color.copy(lerpKey('fog', h));
  renderer.setClearColor(SCENE_FOG.color);
  skyU.uTop.value.copy(lerpKey('top', h)); skyU.uHor.value.copy(lerpKey('hor', h)); skyU.uBot.value.copy(SCENE_FOG.color);
  const sth = (h - 5.6) / 13.3 * PI;
  skyU.uSunDir.value.set(Math.cos(sth), Math.sin(sth) * 0.95, Math.sin(sth) * 0.5 + 0.2).normalize();
  skyU.uSunCol.value.copy(sun.color);
  { const hh = h < 12 ? h + 24 : h; const mth = (hh - 18.9) / 10.7 * PI; skyU.uMoonDir.value.set(-Math.cos(mth) * 0.8, Math.sin(mth) * 0.9, 0.35).normalize(); }
  waterU.uSky.value.copy(skyU.uHor.value).lerp(skyU.uTop.value, 0.4).multiplyScalar(1 - NIGHT * 0.6);
  const inside = CUT.enabled && CUT.b && !UG.zone ? 1 : 0;
  INTERIOR_EX.v = dampf(INTERIOR_EX.v, inside, 2.5, dt);
  renderer.toneMappingExposure = lerpKey('ex', h) * (1 + INTERIOR_EX.v * (0.28 - NIGHT * 0.12));
  hemi.intensity *= 1 + INTERIOR_EX.v * 0.25;
  // underground: the sun goes out, the fog closes in warm and dark. Going down the dark
  // arrives with the slice; coming back up the sky fades in as the world rebuilds
  const k = UG.k, kb = UG.dir > 0 ? 1 : k;
  const fx = EDITOR.active ? Math.max(0, EDITOR.cameraDistance - 25) * 1.3 : 0;   // the editor's camera can stand far back: push the haze back with it
  SCENE_FOG.near = lerp(55, UGL.near, k) + fx; SCENE_FOG.far = lerp(150, UGL.far, k) + fx;
  if (kb > 0.001) {
    sun.intensity *= 1 - k;
    hemi.color.lerp(UGL.sky, k); hemi.groundColor.lerp(UGL.gnd, k); hemi.intensity = lerp(hemi.intensity, UGL.hi, k);
    SCENE_FOG.color.lerp(UGL.fog, kb);
    renderer.setClearColor(SCENE_FOG.color);
    skyU.uTop.value.lerp(UGL.fog, kb); skyU.uHor.value.lerp(UGL.fog, kb); skyU.uBot.value.copy(SCENE_FOG.color);
    renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, UGL.ex, k);
  }
}

// ---- shadow camera follows the focus, snapped to texels -------------------------------
const _sv: THREE.Vector3 = new V3(), _sx: THREE.Vector3 = new V3(), _sy: THREE.Vector3 = new V3();
function updateSun(focus: THREE.Vector3): void {
  const d = SUNDIR;
  _sx.crossVectors(d, UPV).normalize(); _sy.crossVectors(_sx, d).normalize();
  const texel = (SHADOW_HALF * 2) / sun.shadow.mapSize.x;
  const a = Math.round(focus.dot(_sx) / texel) * texel, b = Math.round(focus.dot(_sy) / texel) * texel, c = focus.dot(d);
  _sv.copy(_sx).multiplyScalar(a).addScaledVector(_sy, b).addScaledVector(d, c);
  sun.target.position.copy(_sv);
  sun.position.copy(_sv).addScaledVector(d, 70);
  sun.target.updateMatrixWorld();
}
