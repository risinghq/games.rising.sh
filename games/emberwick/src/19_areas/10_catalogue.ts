// ---- the catalogue ------------------------------------------------------------------------------------------------
// prop specs: t = num | int | enum | color | text | lines | script | size | points
const AP = {
  num: (def: number, min: number, max: number, step = 0.1, o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'num', def, min, max, step, ...o }),
  int: (def: number, min: number, max: number, o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'int', def, min, max, step: 1, ...o }),
  en: (def: EditorPropDefault, opts: string[], o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'enum', def, opts, ...o }),
  col: (def: EditorPropDefault, o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'color', def, ...o }),
  str: (o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'text', def: '', ...o }),
  lines: (o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'lines', def: null, ...o }),
  size: (def: EditorPropDefault, min: EditorPoint, max: EditorPoint, o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({ t: 'size', def, min, max, ...o }),
};
const AK: Record<string, EditorKind> = {};
const AKA: Record<string, string> = { houses: 'house', cottage: 'house', building: 'house', trees: 'tree', bushes: 'bush', rocks: 'rock', stone: 'rock', boulder: 'rock',
  chicken: 'chickens', hen: 'chickens', hens: 'chickens', duck: 'ducks', bat: 'bats', cats: 'cat', person: 'npc', villager: 'npc', folk: 'npc',
  lamp: 'lamppost', lantern: 'lamppost', fire: 'campfire', bonfire: 'campfire', forest: 'grove', wood: 'grove', woods: 'grove', orchard: 'grove',
  road: 'path', track: 'path', hedge: 'hedgerow', drystone: 'wall', level: 'flatten', lake: 'pond', pool: 'pond', mushroom: 'mushrooms', toadstools: 'mushrooms',
  flower: 'flowers', candle: 'candles', zone: 'gloam', enemies: 'gloam', grave: 'gravestone', notice: 'noticeboard', barrels: 'barrel', crates: 'crate', stall: 'stall', market: 'stall' };
function akind(name: string, d: Partial<EditorKind>): EditorKind {
  const K = Object.assign({ name, label: name[0].toUpperCase() + name.slice(1), desc: '', cat: 'Props', icon: 'prop', variants: null, def: null, named: false,
    rot: true, scale: null, lift: false, sticky: false, multi: false, r: 0.6, props: {}, order: 1, ground: null, build: null, clearGrass: 0 }, d) as EditorKind;
  // every key the kind understands, in the order the text writes them
  K.keys = {}; K.korder = [];
  const add = (k: string, sp: EditorPropSpec) => { K.keys[k] = sp; K.korder.push(k); };
  if (!K.multi) add('at', { t: 'xy' });
  if (K.rot) add('rot', AP.num(0, -720, 720, 15, { unit: '°' }));
  if (K.scale) add('scale', K.scale);
  if (K.lift) add('y', AP.num(0, -2, 12, 0.1, { label: 'lift' }));
  for (const [k, sp] of entriesAny(K.props)) if (sp.t !== 'lines' && sp.t !== 'script') add(k, sp);
  if (K.multi) add('points', { t: 'points' });
  for (const [k, sp] of entriesAny(K.props)) if (sp.t === 'lines' || sp.t === 'script') add(k, sp);
  // words that mean themselves: lit, unlit, thatch... (an enum value used on its own)
  K.bare = {};
  const seen: Record<string, string> = {};
  for (const [k, sp] of entriesAny(K.props)) if (sp.t === 'enum' && sp.opts) for (const v of sp.opts) seen[v] = seen[v] ? '?' : k;
  for (const [v, k] of entriesAny(seen)) if (k !== '?' && !(v in K.keys) && !(K.variants || []).includes(v)) K.bare[v] = k;
  K.alias = { rotation: 'rot', turn: 'rot', angle: 'rot', size: 'size', colour: 'color', height: K.props.height ? 'height' : 'y', lift: 'y', points: 'points', pts: 'points' };
  for (const k of Object.keys(K.props)) if (k.endsWith('color')) K.alias[k.replace('color', 'colour')] = k;
  if (K.props.wall && !K.props.color) K.alias.color = K.alias.colour = 'wall';   // a house's colour is its walls
  if (K.props.title) K.alias.subtitle = 'title';   // the panel calls it that
  if (K.props.talk) { K.keys.say = { t: 'script', role: 'say', prop: 'talk' }; K.keys.reply = { t: 'script', role: 'reply', prop: 'talk' }; }
  K.words = [...Object.keys(K.keys), ...Object.keys(K.bare), ...(K.variants || [])];
  AK[name] = K;
  return K;
}
const hexc = (v: string | number): number => typeof v === 'number' ? v : parseInt(String(v).slice(1), 16);
const AC_NAMES: Record<string, string> = { white: '#f2ece0', black: '#1e1a16', red: '#b83a30', green: '#4a7a3a', blue: '#3a5a8a', yellow: '#e0b44a', brown: '#7b5233', grey: '#8a8a84', gray: '#8a8a84',
  purple: '#6a3a7a', orange: '#d8661c', pink: '#e08aa8', gold: '#e0b44a', cream: '#ebe1ca', teal: '#2f6a6a', navy: '#24304a', maroon: '#6b2a2a' };
const fmtc = (n: number): string => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);

// ---- small helpers the builders share -----------------------------------------------------------------------------
function hashStr(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const slug = (s: string): string => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
const q2 = (v: number): number => Math.round(v * 50) / 50;   // random sizes on a coarse grid (keeps the shape cache small)
function inF(o: EditorResolved, fn: () => void, dy = 0): void { B.push(o.x, o.y + dy, o.z, o.ry); try { fn(); } finally { B.pop(); } }
// the ground as it is right now, without whatever pad this object is about to add
function levelAt(x: number, z: number, ry: number, hx: number, hz: number): number {
  const c = Math.cos(ry), s = Math.sin(ry); let sum = 0, n = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const lx = (i / 2) * hx, lz = (j / 2) * hz; sum += terrainHA(x + lx * c + lz * s, z - lx * s + lz * c); n++; }
  return Math.round((sum / n) * 20) / 20;
}
function rangeAt(x: number, z: number, ry: number, hx: number, hz: number): EditorPoint {
  const c = Math.cos(ry), s = Math.sin(ry); let lo = 1e9, hi = -1e9;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const lx = (i / 2) * hx, lz = (j / 2) * hz, h = terrainH(x + lx * c + lz * s, z - lx * s + lz * c); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return [lo, hi];
}
// where a thing stands: on the ground, or on a floor if there's one under it
function ystand(x: number, z: number, lift = 0): number { const t = terrainH(x, z), g = groundAt(x, z, t + lift + 0.6).h; return Math.max(g, t + lift); }
function obbTest(x: number, z: number, ry: number, hx: number, hz: number): (px: number, pz: number, r?: number) => boolean { const c = Math.cos(ry), s = Math.sin(ry); return (px, pz, r = 0) => { const dx = px - x, dz = pz - z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < hx + r && Math.abs(lz) < hz + r; }; }
function clearVeg(h: EditorHandle, test: (x: number, z: number, r: number) => boolean): void { for (const v of BASEVEG) if (test(v.x, v.z, v.r * 0.6)) { vegShow(v, false); h.veg.push(v); } }
function boundsAround(x: number, z: number, r: number): EditorBounds { return { x0: x - r, x1: x + r, z0: z - r, z1: z + r }; }
function boundsPts(pts: EditorPoint[], pad: number): EditorBounds { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad }; }
function bUnion(a: EditorBounds | null, b: EditorBounds | null): EditorBounds | null { if (!a) return b ? { ...b } : null; if (!b) return a; return { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) }; }
const bHit = (a: EditorBounds | null, b: EditorBounds | null): boolean => !!(a && b && a.x0 <= b.x1 && a.x1 >= b.x0 && a.z0 <= b.z1 && a.z1 >= b.z0);
// plants from the valley's own instanced kinds, gathered per object and drawn as instances
function aPlant(h: EditorHandle, kind: string, x: number, z: number, s = 1, o: { v?: number; y?: number; dy?: number; ry?: number; c?: number; col?: boolean; leaves?: boolean } = {}): void {
  const vs = IVEG.kinds.get(kind); if (!vs) return;
  const vi = o.v ?? Math.floor(R() * vs.length), meta = IVEG.meta.get(kind)![vi];
  const y = o.y ?? terrainH(x, z);
  const k = kind + ':' + vi; let L = h.plants.get(k); if (!L) h.plants.set(k, L = []);
  L.push({ x, y: y + (o.dy ?? -0.05), z, s, ry: o.ry ?? rnd(0, TAU), c: o.c ?? (1 + (R() - 0.5) * 0.16) });
  if (o.col !== false && meta.r) addCircW(x, z, meta.r * s, y - 1, y + (meta.h || 3) * s);
  if (meta.canopy && o.leaves !== false) CANOPIES.push({ x, y: y + meta.canopy.y * s, z, c: meta.canopy.c, r: meta.canopy.r * s, pine: meta.canopy.pine });
}
function flushPlants(h: EditorHandle): void {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), p = new V3(), c = new THREE.Color();
  for (const [k, L] of h.plants) {
    const [kind, vi] = k.split(':'), geo = IVEG.kinds.get(kind)![+vi];
    const mesh = new THREE.InstancedMesh(geo, AREAS.vegMat!, L.length);
    L.forEach((it, i) => { q.setFromAxisAngle(UPV, it.ry); sc.set(it.s, it.s, it.s); p.set(it.x, it.y, it.z); mesh.setMatrixAt(i, m4.compose(p, q, sc)); mesh.setColorAt(i, c.setRGB(it.c, it.c, it.c)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.computeBoundingBox();
    mesh.userData.keepGeo = true;
    h.group!.add(mesh);
  }
  h.plants.clear();
}
// a readable thing: a sign, a notice board, a signpost
function readSpot(h: EditorHandle, o: EditorResolved, verb: string, what: string, lines: string[] | undefined): void {
  if (!lines || !lines.length) return;
  SPOTS.push({ id: h.fid, x: o.x, y: o.y, z: o.z, r: 0.5, verb, name: o.name || what, title: '', act: () => converse(null, async () => { for (const l of lines) await say(o.name || 'It reads', l); }) });
}
