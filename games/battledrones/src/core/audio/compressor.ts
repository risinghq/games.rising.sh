/** A DynamicsCompressorNode's settings. */
export interface CompressorSettings {
  threshold: number;
  knee: number;
  ratio: number;
  attack: number;
  release: number;
}

/** The glue compressor: gentle compression that glues overlapping battle sounds together (knee, attack and release at Web Audio's defaults). */
export const GLUE: Readonly<CompressorSettings> = {
  threshold: -18,
  knee: 30,
  ratio: 4,
  attack: 0.003,
  release: 0.25,
};

/**
 * The automatic makeup gain (dB) Web Audio applies in a hard-knee
 * DynamicsCompressorNode: (1 / curve(1))^0.6, where curve(1) for a signal at
 * full scale is threshold · (1 − 1/ratio) dB. (A soft knee's curve is the
 * implementation's own; the guard only uses a hard one.)
 */
export function compressorMakeupDb(
  c: Pick<CompressorSettings, "threshold" | "ratio">,
): number {
  return 0.6 * Math.max(0, -c.threshold) * (1 - 1 / c.ratio);
}

/**
 * Set a compressor's settings: at `at` (context time) when given, else now,
 * dropping any change still scheduled (the guard's switch to the limiter, when
 * it is turned off again before the switch).
 */
export function setCompressor(
  c: DynamicsCompressorNode,
  s: Readonly<CompressorSettings>,
  at?: number,
): void {
  for (const k of [
    "threshold",
    "knee",
    "ratio",
    "attack",
    "release",
  ] as const) {
    const p = c[k];
    if (at !== undefined) p.setValueAtTime(s[k], at);
    else {
      p.cancelScheduledValues(0);
      p.value = s[k];
    }
  }
}
