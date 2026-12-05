/** Windowed-sinc resampler: taps each side, and fractional phases (the nearest is used: 1/4096-sample steps). */
export const HALF = 16;
export const PHASES = 2048;

/** A windowed-sinc fractional resampler table (cut-off in cycles per source sample). */
export function sincTable(fc: number): Float32Array {
  const t = new Float32Array((PHASES + 1) * 2 * HALF);
  for (let ph = 0; ph <= PHASES; ph++) {
    const frac = ph / PHASES;
    for (let i = 0; i < 2 * HALF; i++) {
      // tap i multiplies source sample k0 − HALF + 1 + i; its distance from the read point
      const d = frac + HALF - 1 - i;
      const s =
        d === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * d) / (Math.PI * d);
      const w =
        Math.abs(d) >= HALF
          ? 0
          : 0.42 +
            0.5 * Math.cos((Math.PI * d) / HALF) +
            0.08 * Math.cos((2 * Math.PI * d) / HALF);
      t[ph * 2 * HALF + i] = s * w;
    }
  }
  return t;
}
