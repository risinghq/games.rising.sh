import { FFT } from "../dsp";
import type { Timing } from "../params";
import type { BandTables } from "../tables";
import type { ModemMode } from "../../transport";

/** The correlator window reaches this far (Hz) past each edge of the band. */
const WINDOW_MARGIN_HZ = 1300;
/** The sync templates re-anchor their rotating oscillator every this many samples. */
const REANCHOR = 256;

/** Where a band sits in the correlator's window of Md FFT bins. */
export interface BandWindow {
  /** First FFT bin of the window. */
  kLo: number;
  /** The band's own bins within the window: [inLo, inHi). */
  inLo: number;
  inHi: number;
}

/** The frequency-domain kernels of one band: 2·conj(spectrum) over its window. */
export interface Kernels {
  /** The band-pass, for x_bp. */
  hRe: Float64Array;
  hIm: Float64Array;
  /** Pattern A's sync template ∗ band-pass. */
  aRe: Float64Array;
  aIm: Float64Array;
  /** Pattern B's sync template ∗ band-pass. */
  bRe: Float64Array;
  bIm: Float64Array;
  /** ‖template‖. */
  tNorm: number;
}

export function bandWindow(
  t: Timing,
  tables: BandTables,
  M: number,
  Md: number,
): BandWindow {
  const b = tables.band;
  const binHz = t.sr / M;
  const kLo = Math.floor((b.loHz - WINDOW_MARGIN_HZ) / binHz);
  if (Math.ceil((b.hiHz + WINDOW_MARGIN_HZ) / binHz) - kLo >= Md)
    throw new Error("band too wide for the correlator window");
  return {
    kLo,
    inLo: Math.ceil(b.loHz / binHz) - kLo,
    inHi: Math.floor(b.hiHz / binHz) + 1 - kLo,
  };
}

/** The band-pass `h` and both sync templates, as kernels over the band's window. */
export function bandKernels(
  t: Timing,
  tables: BandTables,
  M: number,
  Md: number,
  kLo: number,
  h: Float64Array,
): Kernels {
  const fft = new FFT(M);
  const windowSpectrum = (x: Float64Array): [Float64Array, Float64Array] => {
    const re = new Float64Array(M);
    const im = new Float64Array(M);
    re.set(x.subarray(0, Math.min(M, x.length)));
    fft.run(re, im, false);
    const wr = new Float64Array(Md);
    const wi = new Float64Array(Md);
    for (let i = 0; i < Md; i++) {
      wr[i] = 2 * re[kLo + i]!;
      wi[i] = -2 * im[kLo + i]!;
    }
    return [wr, wi];
  };
  const ta = syncTemplate(t, tables, "robust");
  const tb = syncTemplate(t, tables, "fast");
  const [hRe, hIm] = windowSpectrum(h);
  const [aRe, aIm] = windowSpectrum(convolve(ta, h));
  const [bRe, bIm] = windowSpectrum(convolve(tb, h));
  let energy = 0;
  for (let n = 0; n < t.N; n++) energy += ta[n]! * ta[n]!;
  return { hRe, hIm, aRe, aIm, bRe, bIm, tNorm: Math.sqrt(energy) };
}

/** The sync symbol's useful part: the sum of the band's data tones at the pattern's phases. */
function syncTemplate(
  t: Timing,
  tables: BandTables,
  mode: ModemMode,
): Float64Array {
  const b = tables.band;
  const phases = tables.sync[mode];
  const out = new Float64Array(t.N);
  for (let d = 0; d < b.T; d++) {
    const w = (2 * Math.PI * b.hz[b.data[d]!]!) / t.sr;
    const rr = Math.cos(w);
    const ri = Math.sin(w);
    // cos(w·n + φ) by rotation, re-anchored so rounding cannot drift
    for (let n0 = 0; n0 < t.N; n0 += REANCHOR) {
      let cr = Math.cos(w * n0 + phases[d]!);
      let ci = Math.sin(w * n0 + phases[d]!);
      for (let n = n0; n < Math.min(t.N, n0 + REANCHOR); n++) {
        out[n] = out[n]! + cr;
        const nr = cr * rr - ci * ri;
        ci = cr * ri + ci * rr;
        cr = nr;
      }
    }
  }
  return out;
}

function convolve(x: Float64Array, h: Float64Array): Float64Array {
  const y = new Float64Array(x.length + h.length - 1);
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < h.length; j++) y[i + j] = y[i + j]! + x[i]! * h[j]!;
  return y;
}
