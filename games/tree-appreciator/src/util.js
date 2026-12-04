import * as THREE from "three";

/* ============================================================
   Utilities: seeded randomness, easing, colour helpers, noise
   ============================================================ */
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const V3 = THREE.Vector3;
export const UP = new V3(0, 1, 0);

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seed) {
    this.f = mulberry32(seed >>> 0 || 1);
  }
  next() {
    return this.f();
  }
  range(a, b) {
    return a + (b - a) * this.f();
  }
  rr(p) {
    return Array.isArray(p) ? this.range(p[0], p[1]) : p;
  }
  int(a, b) {
    return Math.min(b, Math.floor(a + (b - a + 1) * this.f()));
  }
  ri(p) {
    return Array.isArray(p) ? this.int(p[0], p[1]) : p;
  }
  pick(arr) {
    return arr[Math.floor(this.f() * arr.length) % arr.length];
  }
  chance(p) {
    return this.f() < p;
  }
  sign() {
    return this.f() < 0.5 ? -1 : 1;
  }
  seed() {
    return (this.f() * 4294967296) >>> 0;
  }
  gauss() {
    let u = 0;
    while (u === 0) u = this.f();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * this.f());
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.f() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  weighted(items, wfn) {
    let total = 0;
    const ws = items.map((it) => {
      const w = Math.max(0, wfn(it));
      total += w;
      return w;
    });
    if (total <= 0) return null;
    let r = this.f() * total;
    for (let i = 0; i < items.length; i++) {
      r -= ws[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }
  unit(out) {
    // random unit vector
    const z = this.range(-1, 1),
      a = this.range(0, TAU),
      r = Math.sqrt(1 - z * z);
    return (out || new V3()).set(r * Math.cos(a), z, r * Math.sin(a));
  }
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
export const easeOutBack = (t) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** sRGB hex -> linear THREE.Color (for lighting maths) */
export function lin(hex) {
  return new THREE.Color(hex).convertSRGBToLinear();
}
/** mix two sRGB hex strings, returns css hex */
function mixHex(a, b, t) {
  const ca = new THREE.Color(a),
    cb = new THREE.Color(b);
  return "#" + ca.lerp(cb, t).getHexString();
}
export function shadeHex(a, k) {
  // k<1 darker, >1 lighter (in sRGB)
  const c = new THREE.Color(a);
  c.r = clamp(c.r * k, 0, 1);
  c.g = clamp(c.g * k, 0, 1);
  c.b = clamp(c.b * k, 0, 1);
  return "#" + c.getHexString();
}

/* Smooth 1-D value noise (for hills) */
function vnoise1(x, seed) {
  const i = Math.floor(x),
    f = x - i;
  const h = (n) => {
    const s = Math.sin((n + seed * 13.17) * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u);
}
export function fbm1(x, seed, oct = 4) {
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
export function makeNoise2(seed) {
  const r = new RNG(seed),
    P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = r.next();
  const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
  return function (x, y) {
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

export function fmtInt(n) {
  return Math.round(n).toLocaleString("en-US");
}
export function fmtTime(s) {
  s = Math.max(0, Math.round(s));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function pad3(n) {
  return String(n).padStart(3, "0");
}

export const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) {
      return false;
    }
  },
};
