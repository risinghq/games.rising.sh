/** Seeded noise: nothing here reads Math.random, so one seed decides the room. */
import { BLOCK } from "./ring";

export function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(r: () => number): number {
  return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
}

/** Gaussian noise, precomputed: each block reads 128 values from a random place. */
export const NOISE = 1 << 16;
let noiseTable: Float32Array | null = null;
export function gaussTable(): Float32Array {
  if (noiseTable) return noiseTable;
  const r = mulberry(0x6e6f6973);
  noiseTable = new Float32Array(NOISE + BLOCK);
  for (let i = 0; i < NOISE + BLOCK; i++) noiseTable[i] = gauss(r);
  return noiseTable;
}
