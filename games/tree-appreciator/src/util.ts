import * as THREE from "three";

/* ============================================================
   Utilities: seeded randomness, easing, colour helpers, noise
   ============================================================ */
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const V3 = THREE.Vector3;
export const UP = new V3(0, 1, 0);

/** Anything `new THREE.Color()` takes: a colour, a css string or a hex number. */
export type ColorInput = THREE.Color | string | number;

function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number, or a `[min, max]` range to draw from. */
export type Range = number | readonly [number, number];

export class RNG {
  private readonly f: () => number;
  constructor(seed: number) {
    this.f = mulberry32(seed >>> 0 || 1);
  }
  next(): number {
    return this.f();
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.f();
  }
  rr(p: Range): number {
    return typeof p === "number" ? p : this.range(p[0], p[1]);
  }
  int(a: number, b: number): number {
    return Math.min(b, Math.floor(a + (b - a + 1) * this.f()));
  }
  ri(p: Range): number {
    return typeof p === "number" ? p : this.int(p[0], p[1]);
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.f() * arr.length) % arr.length]!;
  }
  chance(p: number): boolean {
    return this.f() < p;
  }
  sign(): 1 | -1 {
    return this.f() < 0.5 ? -1 : 1;
  }
  seed(): number {
    return (this.f() * 4294967296) >>> 0;
  }
  gauss(): number {
    let u = 0;
    while (u === 0) u = this.f();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * this.f());
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.f() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    return arr;
  }
  weighted<T>(items: readonly T[], wfn: (item: T) => number): T | null {
    let total = 0;
    const ws = items.map((it) => {
      const w = Math.max(0, wfn(it));
      total += w;
      return w;
    });
    if (total <= 0) return null;
    let r = this.f() * total;
    for (let i = 0; i < items.length; i++) {
      r -= ws[i]!;
      if (r <= 0) return items[i]!;
    }
    return items[items.length - 1]!;
  }
  /** A random unit vector. */
  unit(out?: THREE.Vector3): THREE.Vector3 {
    const z = this.range(-1, 1),
      a = this.range(0, TAU),
      r = Math.sqrt(1 - z * z);
    return (out || new V3()).set(r * Math.cos(a), z, r * Math.sin(a));
  }
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (x: number, a: number, b: number): number =>
  x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;
export const smooth = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutBack = (t: number): number => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const angDiff = (a: number, b: number): number => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** sRGB hex -> linear THREE.Color (for lighting maths) */
export function lin(hex: ColorInput): THREE.Color {
  return new THREE.Color(hex).convertSRGBToLinear();
}
/** Scale an sRGB colour's channels by `k` (below 1 darker, above 1 lighter); returns css hex. */
export function shadeHex(a: ColorInput, k: number): string {
  const c = new THREE.Color(a);
  c.r = clamp(c.r * k, 0, 1);
  c.g = clamp(c.g * k, 0, 1);
  c.b = clamp(c.b * k, 0, 1);
  return "#" + c.getHexString();
}

/* Smooth 1-D value noise (for hills) */
function vnoise1(x: number, seed: number): number {
  const i = Math.floor(x),
    f = x - i;
  const h = (n: number) => {
    const s = Math.sin((n + seed * 13.17) * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u);
}
export function fbm1(x: number, seed: number, oct = 4): number {
  let a = 0.5,
    s = 0,
    f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise1(x * f, seed + i * 7);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

/* Cheap 2-D value noise for textures */
export function makeNoise2(seed: number): (x: number, y: number) => number {
  const r = new RNG(seed),
    P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = r.next();
  const at = (x: number, y: number) => P[((y & 255) << 8) | (x & 255)]!;
  return function (x: number, y: number) {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      xf = x - xi,
      yf = y - yi;
    const u = xf * xf * (3 - 2 * xf),
      v = yf * yf * (3 - 2 * yf);
    return lerp(
      lerp(at(xi, yi), at(xi + 1, yi), u),
      lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u),
      v,
    );
  };
}

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
export function fmtTime(s: number): string {
  s = Math.max(0, Math.round(s));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function pad3(n: number): string {
  return String(n).padStart(3, "0");
}

export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k: string, v: unknown): boolean {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) {
      return false;
    }
  },
};
