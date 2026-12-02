// ============================================================================
//  THE GLOAM — cold shadows that drift out of the wild places after dark and
//  go for your lantern. Warmth is your health; fire is your weapon.
// ============================================================================
interface RulesEnemyStats { hp: number; speed: number; r: number; dmg: number; rate: number; reach: number; size: number; h: number; }
interface RulesCombatZone { id?: string; x: number; z: number; r: number; max: number; types?: string[]; water?: boolean; inside?: boolean; when?: () => boolean; }
interface RulesEnemyOptions { hp?: number; zone?: RulesCombatZone | string; ug?: boolean; }
interface RulesEnemyRing { a: number; sp: number; cx: number; cz: number; r: number; }
interface RulesEnemy {
  type: string; T: RulesEnemyStats; x: number; z: number; y: number; vx: number; vz: number; hp: number; hpMax: number; atkT: number; stag: number; hitT: number; t: number; home: { x: number; z: number }; zone?: RulesCombatZone | string; g: THREE.Group; mat: THREE.ShaderMaterial; alive: boolean; fade: number; ug: boolean; ry: number; lure: unknown; boss?: boolean; bossScale?: number; vulnerable?: boolean; phase?: number; slamT?: number; spawnT?: number; vulnT?: number; homeX?: number; homeZ?: number; shroud?: THREE.Mesh<THREE.IcosahedronGeometry, THREE.ShaderMaterial>; dieT?: number; bossShrugT?: number; homeward?: boolean; ring?: RulesEnemyRing | null; lunge?: number; }
interface RulesSafeCircle { x: number; z: number; r: number; village?: boolean; }
interface RulesSlamDecal { mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; x: number; y: number; z: number; r: number; warn: number; dmg: number; t: number; fired?: boolean; }
interface RulesBoltDecal { bolt: true; x: number; y: number; z: number; e: RulesEnemy; t: number; }
type RulesCombatDecal = RulesSlamDecal | RulesBoltDecal;
interface RulesCombatState { enemies: RulesEnemy[]; down: boolean; regenT: number; spawnT: number; zones: RulesCombatZone[]; hurtFx: number; calm: boolean; boss: RulesEnemy | null; decals: RulesCombatDecal[]; kills: number; villageOpen?: boolean; faintHook?: (() => void) | null; }

const COMBAT: RulesCombatState = { enemies: [], down: false, regenT: 0, spawnT: 0, zones: [], hurtFx: 0, calm: false, boss: null, decals: [], kills: 0 };
const ENEMY: Record<string, RulesEnemyStats> = {
  gloamling: { hp: 3, speed: 2.4, r: 0.38, dmg: 1, rate: 1.0, reach: 0.95, size: 0.42, h: 0.85 },
  shade: { hp: 6, speed: 1.85, r: 0.5, dmg: 2, rate: 1.7, reach: 1.45, size: 0.62, h: 1.25 },
};
const GLOAM_VS: string = `uniform float uT; uniform float uSeed; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec3 p = position; float w = sin(p.y * 7.0 + uT * 4.0 + uSeed) * 0.07 + sin(p.x * 6.0 - uT * 3.1 + uSeed * 2.0) * 0.06 + sin(p.z * 5.0 + uT * 2.3) * 0.05;
  p += normal * w; vY = position.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const GLOAM_FS: string = `uniform vec3 uCore; uniform vec3 uRim; uniform float uHit; uniform float uFade; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.0);
  vec3 c = mix(uCore, uRim, f) + uHit * vec3(1.6, 1.4, 1.1);
  gl_FragColor = vec4(c, (0.82 + f * 0.18) * uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function gloamMaterial(core = 0x07040c, rim = 0x7a52d8): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSeed: { value: rnd(0, 10) }, uCore: { value: new THREE.Color(core) }, uRim: { value: new THREE.Color(rim) }, uHit: { value: 0 }, uFade: { value: 1 } },
    vertexShader: GLOAM_VS, fragmentShader: GLOAM_FS, transparent: true, depthWrite: true,
  });
}
const GL_GEO = { body: new THREE.IcosahedronGeometry(1, 2), eye: new THREE.SphereGeometry(1, 8, 6) };
const EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xd8f0ff });
const BOSS_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xffe0a0 });
function makeGloamMesh(type: string): { g: THREE.Group; mat: THREE.ShaderMaterial } {
  const T = ENEMY[type] || ENEMY.gloamling, g = new THREE.Group(), mat = gloamMaterial();
  if (type === 'shade') {
    const lg = new THREE.LatheGeometry([[0.001, 0], [0.42, 0.08], [0.5, 0.5], [0.4, 1.1], [0.3, 1.5], [0.36, 1.75], [0.3, 2.0], [0.001, 2.1]].map((p) => new THREE.Vector2(p[0], p[1])), 12);
    const body = new THREE.Mesh(lg, mat); g.add(body);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(GL_GEO.eye, EYE_MAT); e.scale.setScalar(0.055); e.position.set(s * 0.12, 1.82, 0.3); g.add(e); }
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 6), mat); a.position.set(s * 0.52, 1.1, 0.1); a.rotation.z = s * 0.5; g.add(a); }
  } else {
    const body = new THREE.Mesh(GL_GEO.body, mat); body.scale.set(T.size, T.size * 1.1, T.size); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(T.size * 0.7, T.size * 2.2, 8), mat); tail.rotation.x = PI / 2 + 0.3; tail.position.set(0, -0.05, -T.size * 1.2); g.add(tail);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(GL_GEO.eye, EYE_MAT); e.scale.setScalar(T.size * 0.16); e.position.set(s * T.size * 0.38, T.size * 0.2, T.size * 0.86); g.add(e); }
  }
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; });
  scene.add(g);
  return { g, mat };
}
function spawnEnemy(type: string, x: number, z: number, o: RulesEnemyOptions = {}): RulesEnemy {
  const T = ENEMY[type]!, m = makeGloamMesh(type);
  const y = groundAt(x, z, 60).h;
  const e: RulesEnemy = { type, T, x, z, y, vx: 0, vz: 0, hp: o.hp ?? T.hp, hpMax: o.hp ?? T.hp, atkT: rnd(0.3, 1), stag: 0, hitT: 0, t: rnd(0, 10), home: { x, z }, zone: o.zone, g: m.g, mat: m.mat, alive: true, fade: 0, ug: !!o.ug, ry: rnd(0, TAU), lure: null, ring: null };
  COMBAT.enemies.push(e);
  return e;
}
function killEnemy(e: RulesEnemy, quiet = false): void {
  e.alive = false; e.dieT = 0;
  if (quiet) { e.dieT = 1; return; }
  COMBAT.kills++; G.stats.gloam++;
  AUDIO.gloamDie?.();
  // the shadow unravels and drifts away north-east, home toward the Hollow
  for (let i = 0; i < 34; i++) PS.n.spawn(e.x + rnd(-0.4, 0.4), e.y + rnd(0.3, 1.2) * (e.type === 'shade' ? 1.6 : 1), e.z + rnd(-0.4, 0.4), rnd(0.2, 1.2), rnd(0.6, 1.6), rnd(-1.8, -0.4), rnd(1.4, 2.6), 0.25, 0.6, _pc.set(pick([0x1a1024, 0x2a1a3a, 0x120a1a])), 0.75, 0, { drag: 0.6, ly: e.ug ? 1 : 0 });
  for (let i = 0; i < 16; i++) PS.a.spawn(e.x, e.y + 0.6, e.z, rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2), rnd(0.4, 0.9), 0.12, 0.02, _pc.set(pick([0xb08aff, 0x7a52d8, 0xe0d0ff])), 1.3, 0, { shape: 2, drag: 2, ly: e.ug ? 1 : 0 });
  if (G.flags.lantern) G.flame = Math.min(G.flameMax, G.flame + (e.type === 'shade' ? 1 : 0.5));
}
function hurtEnemiesAround(x: number, z: number, r: number, dmg: number, kb: number): number {
  let n = 0;
  for (const e of COMBAT.enemies) {
    if (!e.alive || e.boss && !e.vulnerable) { if (e.boss && Math.hypot(e.x - x, e.z - z) < r + 2.5) e.bossShrugT = 0.6; continue; }
    const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz);
    if (d > r + (e.boss ? 2.6 : 0)) continue;
    e.hp -= dmg; e.hitT = 0.25; n++;
    if (!e.boss) { e.stag = 0.6; e.vx = dx / (d || 1) * kb; e.vz = dz / (d || 1) * kb; }
    if (e.hp <= 0) { if (e.boss) bossDefeated(e); else killEnemy(e); }
  }
  return n;
}
function hurtEnemy(e: RulesEnemy, dmg: number): void {
  if (!e.alive || (e.boss && !e.vulnerable)) return;
  e.hp -= dmg; e.hitT = 0.2;
  if (e.hp <= 0) { if (e.boss) bossDefeated(e); else killEnemy(e); }
}
