import { BLOCK } from "./ring";

export interface SpeakerModel {
  /** y = x + h2·x² + h3·x³ + h5·x⁵ (x in full-scale units). */
  h2: number;
  h3: number;
  h5: number;
}

export const DEFAULT_SPEAKER: SpeakerModel = { h2: 0.07, h3: 0.09, h5: 0.14 };

/**
 * The speaker's nonlinearity at twice the rate: upsample with a half-band
 * filter, apply the polynomial, filter and decimate. (At the base rate the
 * guest band's second harmonic, 32–38 kHz, would fold back to 6–16 kHz, right
 * into the other band.) The half-band passes 19 kHz of a 44.1 kHz base and
 * stops what folds back by 50 dB, under products already 40 dB down; the
 * whole is a fixed delay of K samples.
 */
export class Speaker {
  private readonly m: SpeakerModel;
  private readonly h: Float64Array;
  /** Half the half-band's length, and the model's delay in samples. */
  readonly K = 23;
  /** Base-rate history (the last K samples, then the block) and 2×-rate history (the last 2K, then the block's). */
  private readonly hx: Float64Array;
  private readonly hw: Float64Array;

  constructor(m: SpeakerModel) {
    this.m = m;
    const K = this.K;
    this.h = new Float64Array(2 * K + 1);
    const beta = 4.6;
    const i0 = (v: number) => {
      let s = 1;
      let t = 1;
      for (let k = 1; k < 40; k++) {
        t *= (v * v) / (4 * k * k);
        s += t;
      }
      return s;
    };
    // half-band: ½ at the centre, sin(πk/2)/(πk) elsewhere (zero at even k), Kaiser-windowed
    for (let k = -K; k <= K; k++) {
      const ideal = k === 0 ? 0.5 : Math.sin((Math.PI * k) / 2) / (Math.PI * k);
      const r = k / K;
      this.h[k + K] =
        ideal * (i0(beta * Math.sqrt(Math.max(0, 1 - r * r))) / i0(beta));
    }
    this.hx = new Float64Array(K + BLOCK);
    this.hw = new Float64Array(2 * K + 2 * BLOCK);
  }

  /** In place: buf[off … off + n − 1], n ≤ 128. */
  run(buf: Float32Array, off: number, n: number): void {
    const K = this.K;
    const h = this.h;
    const hx = this.hx;
    const hw = this.hw;
    const { h2, h3, h5 } = this.m;
    for (let i = 0; i < n; i++) hx[K + i] = buf[off + i]!;
    for (let i = 0; i < n; i++) {
      // the 2× pair centred on base sample c = (newest − (K+1)/2): x[c], and the interpolation between c and c + 1
      const qc = K + i - (K + 1) / 2;
      let odd = 0;
      for (let k = 1; k <= K; k += 2)
        odd += h[K + k]! * (hx[qc - (k - 1) / 2]! + hx[qc + (k + 1) / 2]!);
      const u = hx[qc]!;
      const v = 2 * odd;
      const u2 = u * u;
      const v2 = v * v;
      hw[2 * K + 2 * i] = u + h2 * u2 + h3 * u2 * u + h5 * u2 * u2 * u;
      hw[2 * K + 2 * i + 1] = v + h2 * v2 + h3 * v2 * v + h5 * v2 * v2 * v;
      // low-pass at 2× and keep the even samples
      const e = K + 2 * i + 1;
      let y = 0.5 * hw[e]!;
      for (let k = 1; k <= K; k += 2)
        y += h[K + k]! * (hw[e - k]! + hw[e + k]!);
      buf[off + i] = y;
    }
    hx.copyWithin(0, n, n + K);
    hw.copyWithin(0, 2 * n, 2 * n + 2 * K);
  }
}
