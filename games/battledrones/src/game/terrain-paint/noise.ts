/** Seeded value noise and the small easing helpers the painter shares. */

const NT = 256;
const NM = NT - 1;

/** A seeded lattice of random values (value noise reads it, wrapping every 256 cells). */
export function noiseTable(seed: number): Float32Array {
  const t = new Float32Array(NT * NT);
  let h = (seed ^ 0x5bd1e995) | 0;
  for (let i = 0; i < t.length; i++) {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;
    t[i] = (h >>> 0) / 4294967296;
  }
  return t;
}

/** Smooth value noise in 0..1 off a table (its lattice turned 37°, so no grid-aligned squares show). */
export function vn(T: Float32Array, px: number, py: number): number {
  const x = px * 0.8 - py * 0.6;
  const y = px * 0.6 + py * 0.8;
  const xf = Math.floor(x);
  const yf = Math.floor(y);
  let fx = x - xf;
  let fy = y - yf;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const x0 = xf & NM;
  const x1 = (xf + 1) & NM;
  const y0 = (yf & NM) * NT;
  const y1 = ((yf + 1) & NM) * NT;
  const a = T[y0 + x0]!;
  const b = T[y0 + x1]!;
  const c = T[y1 + x0]!;
  const d = T[y1 + x1]!;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** A tile-centred field, bilinear at tile point (u, v). */
export function sample(f: Float32Array, S: number, u: number, v: number): number {
  const gx = Math.min(S - 1, Math.max(0, u - 0.5));
  const gy = Math.min(S - 1, Math.max(0, v - 0.5));
  const i = Math.min(S - 2, Math.floor(gx));
  const j = Math.min(S - 2, Math.floor(gy));
  const fx = gx - i;
  const fy = gy - j;
  const k = j * S + i;
  const a = f[k]!;
  const b = f[k + 1]!;
  const c = f[k + S]!;
  const d = f[k + S + 1]!;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
