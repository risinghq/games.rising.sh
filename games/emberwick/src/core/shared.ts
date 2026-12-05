import * as THREE from "three";

// ============================================================================
//  EMBERWICK ENGINE · core
//  math helpers, procedural surface shader, geometry batching, physics world
// ============================================================================

export type CoreVec2 = [number, number];
export type CoreVec3 = [number, number, number];
type CoreRng = () => number;
export interface CorePoint {
  x: number;
  z: number;
}
export interface CoreCircle extends CorePoint {
  r: number;
}
export interface CoreEllipse extends CorePoint {
  rx: number;
  rz: number;
}

export const PI = Math.PI,
  TAU = PI * 2;
export const V3 = THREE.Vector3;
export const clamp = (v: number, a: number, b: number): number =>
  v < a ? a : v > b ? b : v;
export const escH = (s: unknown): string =>
  String(s).replace(
    /[&<>"]/g,
    (c) =>
      (
        { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<
          string,
          string
        >
      )[c],
  );
export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;
export const sstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const dampf = (a: number, b: number, k: number, dt: number): number =>
  a + (b - a) * (1 - Math.exp(-k * dt));
const wrapA = (a: number): number => {
  a = (a + PI) % TAU;
  if (a < 0) a += TAU;
  return a - PI;
};
export const dampA = (a: number, b: number, k: number, dt: number): number =>
  a + wrapA(b - a) * (1 - Math.exp(-k * dt));
export const DEG = PI / 180;
export const UPV = new V3(0, 1, 0);
export const IS_TOUCH = matchMedia(
  "(hover: none) and (pointer: coarse)",
).matches;
export function entriesOf<T extends object>(o: T): [keyof T, T[keyof T]][] {
  return Object.keys(o).map((key) => [key as keyof T, o[key as keyof T]]);
}
export function valuesOf<T extends object>(o: T): T[keyof T][] {
  return Object.keys(o).map((key) => o[key as keyof T]);
}
export const qsaAll = (s: string): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(s),
];

declare global {
  interface Window {
    __ew?: Record<string, unknown>;
    __hold?: boolean;
    webkitAudioContext?: typeof AudioContext;
    claude?: { use?: (feature: string) => unknown };
  }
}

export function makeRng(seed: number): CoreRng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export let R: CoreRng = makeRng(20261020);
export const rnd = (a = 0, b = 1): number => a + (b - a) * R();
const rint = (a: number, b: number): number => Math.floor(rnd(a, b + 1));
export const pick = <T>(arr: ArrayLike<T>): T =>
  arr[Math.floor(R() * arr.length)];

export function hash2(x: number, z: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number): number {
  const xi = Math.floor(x),
    zi = Math.floor(z),
    xf = x - xi,
    zf = z - zi;
  const u = xf * xf * (3 - 2 * xf),
    v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi),
    b = hash2(xi + 1, zi),
    c = hash2(xi, zi + 1),
    d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x: number, z: number, oct = 4): number {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, z * f);
    n += a;
    f *= 2.03;
    a *= 0.5;
  }
  return s / n;
}

// ---- colours (THREE.Color converts sRGB hex -> linear working space) -------
const _colCache = new Map<string | number, THREE.Color>();
export function col(c: THREE.ColorRepresentation): THREE.Color {
  if (c instanceof THREE.Color) return c;
  let v = _colCache.get(c);
  if (!v) {
    v = new THREE.Color(c);
    _colCache.set(c, v);
  }
  return v;
}
export const shade = (c: THREE.ColorRepresentation, k: number): THREE.Color =>
  col(c).clone().multiplyScalar(k);
const mixc = (
  a: THREE.ColorRepresentation,
  b: THREE.ColorRepresentation,
  t: number,
): THREE.Color => col(a).clone().lerp(col(b), t);
export const vary = (c: THREE.ColorRepresentation, amt = 0.08): THREE.Color =>
  col(c)
    .clone()
    .multiplyScalar(1 + (R() - 0.5) * 2 * amt);

export function setR(value: typeof R): void {
  R = value;
}
