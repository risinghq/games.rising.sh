// ============================================================================
//  Furniture & prop library. Each function builds in the Builder's current
//  frame: (x, z) on the floor, ry = rotation, local +z is the "front".
// ============================================================================
import * as THREE from 'three';
import { makeRng } from '../core/shared.js';
import { PAT } from '../core/materials/pattern_ids_uniforms.js';
import { B } from '../core/geometry/builder.js';
import { box, cyl, sph } from '../core/geometry/primitives.js';
import { terrainH } from '../core/terrain/height_cache.js';
import { FadeGroup } from '../core/fade_groups.js';
import { addEmitter } from '../core/emitters.js';
import { Building } from '../build/building_state.js';
import { kfire } from '../reg_b/region-types-paths.js';

export type GeomColor = number | THREE.Color;
export type GeomVec2 = [number, number];
export type GeomVec3 = [number, number, number];
type GeomRng = () => number;
type GeomAnim = (dt: number, t: number) => void;

interface GeomCtx {
  b: Building | null;
  f: number;
  grp: FadeGroup | null;
  ug: boolean;
  zone: string | null;
}
interface GeomEmitter {
  p: THREE.Vector3;
  color: THREE.Color;
  int: number;
  range: number;
  flick: number;
  night: number;
  b: Building | null;
  f: number;
  glow: number;
  grp: FadeGroup | null;
  seed: number;
  on: number;
  outdoor: boolean;
  prio: number;
  ug: boolean;
  zone: string | null;
  day: number;
}
interface GeomLightOptions {
  color?: GeomColor;
  int?: number;
  range?: number;
  flick?: number;
  night?: number;
  glow?: number;
  prio?: number;
  day?: number;
  ug?: boolean;
  zone?: string | null;
  b?: Building | null;
  f?: number;
  grp?: FadeGroup | null;
}
export interface GeomPropOptions extends GeomLightOptions {
  h?: number;
  s?: number;
  w?: number;
  d?: number;
  r?: number;
  y?: number;
  c?: GeomColor;
  len?: number;
  cloth?: GeomColor;
  blanket?: GeomColor;
  cushion?: GeomColor;
  fill?: 'apples' | 'cabbage';
  top?: 'apples' | null;
  goods?: 'produce' | 'cloth' | 'pots' | 'empty';
  holder?: boolean;
  light?: boolean;
  nocol?: boolean;
  back?: boolean;
  candle?: boolean;
  lying?: boolean;
  ry?: number;
  n?: number;
  chain?: number;
  kf?: string;
  kind?: string;
  lit?: boolean;
  label?: string;
  memory?: unknown;
  teach?: unknown;
  locked?: string;
  ground?: boolean;
}
export interface GeomFireSource {
  p: THREE.Vector3;
  s: number;
  b: Building | null;
  f: number;
  ug?: boolean;
  kf?: { lit: boolean; kind: string };
  forge?: boolean;
}
interface GeomSmokeSource {
  p: THREE.Vector3;
  rate: number;
  acc: number;
  when?: () => boolean;
}
interface GeomBubbler {
  p: THREE.Vector3;
  c: THREE.Color;
  b: Building | null;
  f: number;
  r: number;
  ug?: boolean;
}
interface GeomSparkle {
  p: THREE.Vector3;
  r: number;
  c: THREE.Color;
  rate: number;
  b?: Building | null;
  f?: number;
  ug?: boolean;
}
interface GeomFestivalLight {
  p: THREE.Vector3;
  c: GeomColor;
}

export const WOOD: Record<'dark' | 'mid' | 'light' | 'red' | 'pale' | 'ash' | 'black', number> = { dark: 0x4a2f1f, mid: 0x7b5233, light: 0xa47a4c, red: 0x6b3a24, pale: 0xc4a073, ash: 0x8d7b62, black: 0x2c2018 };
export const MET: Record<'iron' | 'brass' | 'copper' | 'steel' | 'gold', number> = { iron: 0x3c3d42, brass: 0xc79b3e, copper: 0xb0643a, steel: 0x9aa1a8, gold: 0xe0b44a };
export const CTX: GeomCtx = { b: null, f: 0, grp: null, ug: false, zone: null };

// outdoor props sit on the terrain: at the frame depth stored in B.ground a prop's local
// origin is lifted to the ground under it (indoors and inside nested props this is 0)
export function gy(x: number, z: number) {
  if (B.ground < 0 || B.st.length !== B.ground) return 0;
  const p= B.wp(x, 0, z);
  return terrainH(p.x, p.z) - p.y;
}
export const FIRES: GeomFireSource[] = [];      // ember / flame particle sources
export const SMOKES: GeomSmokeSource[] = [];     // chimney smoke sources
export const BUBBLERS: GeomBubbler[] = [];   // cauldron bubble sources
export const SPARKLES: GeomSparkle[] = [];   // magic sparkle sources
export const ANIMS: GeomAnim[] = [];      // animated scenery callbacks (dt, t)

export function light(x: number, y: number, z: number, o: GeomPropOptions) { return addEmitter(x, y, z, { b: CTX.b, f: CTX.f, grp: CTX.grp, ...o }); }

export function flame(x: number, y: number, z: number, s: number = 1) {
  cyl(x, y, z, 0, 0.036 * s, 0.11 * s, 5, 0xffa63c, 0, { em: 3.2, occ: 0 });
  sph(x, y + 0.03 * s, z, 0.022 * s, 0xfff0c0, 0, { em: 4, det: 0, occ: 0 });
}
export function candle(x: number, y: number, z: number, o: GeomPropOptions = {}) {
  const h= o.h ?? 0.16;
  if (o.holder !== false) cyl(x, y, z, 0.05, 0.06, 0.02, 8, MET.brass, PAT.METAL);
  cyl(x, y + 0.02, z, 0.022, 0.024, h, 6, 0xf1e4c0, 0);
  flame(x, y + 0.02 + h, z, o.s || 1);
  if (o.light) light(x, y + h + 0.14, z, { color: 0xffb35a, int: o.int ?? 1.4, range: o.range ?? 4, glow: o.glow ?? 0.3, flick: 0.2 });
}
export function fire(x: number, y: number, z: number, s: number = 1, o: GeomPropOptions = {}) {
  box(x - 0.12 * s, y, z, 0.6 * s, 0.1 * s, 0.12 * s, WOOD.black, PAT.BARK, { ry: 0.45 });
  box(x + 0.1 * s, y, z + 0.04, 0.55 * s, 0.1 * s, 0.12 * s, WOOD.dark, PAT.BARK, { ry: -0.5 });
  if (o.kf) {   // a fire the lantern can kindle: the flames are built live by the magic system
    const p= B.wp(x, y + 0.08 * s, z);
    const memory = typeof o.memory === 'string' ? o.memory : undefined, teach = typeof o.teach === 'boolean' ? o.teach : undefined;
    return kfire(o.kf, o.kind ?? 'hearth', p.x, p.y, p.z, { s, lit: o.lit ?? true, b: CTX.b, f: CTX.f, ug: CTX.ug, zone: CTX.zone, color: o.color, int: o.int, range: o.range, label: o.label, memory, teach, locked: o.locked });
  }
  const fr= makeRng(Math.floor((x + 9) * 131 + (z + 7) * 71));
  for (let i= 0; i < 6; i++) {
    cyl(x + (fr() - 0.5) * 0.34 * s, y + 0.08 * s, z + (fr() - 0.5) * 0.16 * s, 0, (0.06 + fr() * 0.06) * s, (0.22 + fr() * 0.3) * s, 5,
      [0xff8a2a, 0xffb347, 0xff6a1a][i % 3], 0, { em: 3.0, occ: 0 });
  }
  sph(x, y + 0.08 * s, z, 0.13 * s, 0xffd27a, 0, { em: 3.5, det: 0, sy: 0.55, occ: 0 });
  FIRES.push({ p: B.wp(x, y + 0.15 * s, z), s, b: CTX.b, f: CTX.f, ug: CTX.ug });
  if (o.light !== false) light(x, y + 0.5 * s, z + 0.2, { color: o.color ?? 0xff8c3c, int: (o.int ?? 9) * s, range: o.range ?? 8, flick: 0.35, glow: 1.3 * s, prio: 2 });
}
