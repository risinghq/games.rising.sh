import type { Timing } from "../params";
import type { BandTables } from "../tables";
import type { ModemMode } from "../../transport";
import type { CandidateQueue } from "./candidates";
import { bandKernels, bandWindow, type Kernels } from "./kernels";

/** ρ is computed at every DECIM-th input sample. */
export const DECIM = 4;
/** Decimated ρ history per band and pattern (with DECIM 4, 131,072 input samples). */
export const RHO_SIZE = 1 << 15;
export const RHO_MASK = RHO_SIZE - 1;
/** Detection thresholds. */
export const RHO_DETECT = 0.4;
export const RHO_MARGIN = 0.15;
export const RHO_KEEP = 0.3;

/** One band's correlator: kernels and its ρ history. */
export class CorrBand {
  readonly tables: BandTables;
  /** First FFT bin of the band's window of Md bins. */
  readonly kLo: number;
  /** The band's own bins within the window: [inLo, inHi). */
  readonly inLo: number;
  readonly inHi: number;
  readonly kernels: Kernels;
  readonly rhoA = new Float32Array(RHO_SIZE);
  readonly rhoB = new Float32Array(RHO_SIZE);
  /**
   * The same histories read as their IEEE-754 bit patterns, for the scans
   * that pick a maximum (a candidate's ±50 ms, a re-correlation's window, the
   * self-monitor's search). ρ is a magnitude over a norm, never negative, so
   * the patterns order exactly as the floats do; and up to ρ = 1 they are
   * below 2^30, so V8 keeps them as small integers. That matters because
   * these scans run about once per sync, too rarely for V8 to optimize them
   * in time: unoptimized, every float they read or returned was boxed on the
   * heap, about 40 kB per sync (tests/link-worklet.test.ts's allocation
   * check failed on Node 24 at 107 bytes per block).
   */
  private readonly bitsA = new Int32Array(this.rhoA.buffer);
  private readonly bitsB = new Int32Array(this.rhoB.buffer);
  /** ρ is known for decimated indices [from, done). */
  from = 0;
  done = 0;
  /** The end (decimated index) of the newest block in which a bin of the band itself was excised (−Infinity: none). */
  excisedTo = -Infinity;
  // the candidate detector
  private best = -1;
  private bestR = 0;

  constructor(
    t: Timing,
    tables: BandTables,
    M: number,
    Md: number,
    h: Float64Array,
  ) {
    this.tables = tables;
    const span = bandWindow(t, tables, M, Md);
    this.kLo = span.kLo;
    this.inLo = span.inLo;
    this.inHi = span.inHi;
    this.kernels = bandKernels(t, tables, M, Md, this.kLo, h);
  }

  /** Forget everything (the band was just switched on). Its history starts at decimated index n. */
  reset(n: number): void {
    this.from = this.done = n;
    this.best = -1;
    this.bestR = 0;
    this.excisedTo = -Infinity;
  }

  /** ρ of one pattern at decimated index n (0 outside what is known; kept a float, see decode.ts). */
  rho(mode: ModemMode, n: number): number {
    const v = (mode === "robust" ? this.rhoA : this.rhoB)[n & RHO_MASK]!;
    return n >= this.from && n < this.done ? v : v * 0;
  }

  /** The stronger pattern's ρ at n. */
  peak(n: number): number {
    const v = Math.max(this.rhoA[n & RHO_MASK]!, this.rhoB[n & RHO_MASK]!);
    return n >= this.from && n < this.done ? v : v * 0;
  }

  /** peak(n) as its bit pattern (0 outside what is known): for comparing only, allocation-free unoptimized too (bitsA). */
  peakBits(n: number): number {
    if (n < this.from || n >= this.done) return 0;
    const a = this.bitsA[n & RHO_MASK]!;
    const b = this.bitsB[n & RHO_MASK]!;
    return a > b ? a : b;
  }

  /** rho(mode, n) as its bit pattern (0 outside what is known): for comparing only (bitsA). */
  rhoBits(mode: ModemMode, n: number): number {
    if (n < this.from || n >= this.done) return 0;
    return (mode === "robust" ? this.bitsA : this.bitsB)[n & RHO_MASK]!;
  }

  /** Feed the detector the new values [n0, n1); push candidates. */
  detect(
    n0: number,
    n1: number,
    W: number,
    F: number,
    out: CandidateQueue,
  ): void {
    for (let n = n0; n < n1; n++) {
      const r = this.peak(n);
      if (r >= RHO_DETECT && (this.best < 0 || r > this.bestR)) {
        this.best = n;
        this.bestR = r;
      }
      if (this.best >= 0 && n - this.best >= W) {
        this.finalize(this.best, W, F, out);
        this.best = -1;
        this.bestR = 0;
      }
    }
  }

  private finalize(c: number, W: number, F: number, out: CandidateQueue): void {
    const rb = this.peakBits(c);
    for (let i = c - W; i <= c + W; i++) if (this.peakBits(i) > rb) return;
    const r = this.peak(c);
    const a = this.rho("robust", c);
    const b = this.rho("fast", c);
    if (Math.abs(a - b) < RHO_MARGIN) return;
    const mode: ModemMode = a > b ? "robust" : "fast";
    out.push(this, this.firstPath(c, mode, F), mode, r);
  }

  /**
   * The first path: the earliest sample within F (15 ms) before the maximum
   * at c whose ρ reaches half the maximum's (the crossing interpolated between
   * the decimated samples). Returns an input frame.
   */
  firstPath(c: number, mode: ModemMode, F: number): number {
    const thr = 0.5 * this.rho(mode, c);
    for (let i = Math.max(this.from, c - F); i <= c; i++) {
      const v = this.rho(mode, i);
      if (v < thr) continue;
      const u = i > this.from && i > c - F ? this.rho(mode, i - 1) : v;
      const frac = u < thr ? (thr - u) / Math.max(v - u, 1e-12) : 1;
      return DECIM * (i - 1 + Math.min(1, frac));
    }
    return DECIM * c;
  }
}
