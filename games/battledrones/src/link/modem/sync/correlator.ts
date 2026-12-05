import { FFT, selectInPlace } from "../dsp";
import { DECIM, RHO_MASK, type CorrBand } from "./band";

/** A correlator FFT bin this many times the band's median power is a narrowband interferer, and is zeroed. */
const EXCISE = 30;
/** One job runs about this many points' worth of FFT passes. */
const JOB_POINTS = 2048;

/** Where a block's samples come from. */
export interface BlockSource {
  copy(from: number, to: number, dst: Float64Array, off: number): void;
}

/**
 * The FFT pipeline for one block of M input samples. The block's forward FFT
 * is shared by every band; each band then runs three small inverse FFTs
 * (x_bp's energy, pattern A, pattern B), each in `bandSplits` pieces. The
 * caller schedules the pieces, one per job.
 */
export class BlockCorrelator {
  /** Each band's inverse FFTs run in this many jobs. */
  readonly bandSplits: number;
  /** Values the job loops (block packing, spectra, kernel products, outputs) visited so far. */
  jobValues = 0;
  /** Correlator bins zeroed as narrowband interference, in all. */
  excised = 0;
  private readonly half: FFT;
  private readonly small: FFT;
  /** The forward FFT runs in this many jobs; the next part to run (≥ forwardParts: done). */
  private readonly forwardParts: number;
  private forwardNext = 0;
  /** The block in progress: its first decimated output. */
  private n0 = 0;
  private readonly inBuf: Float64Array;
  private readonly zRe: Float64Array;
  private readonly zIm: Float64Array;
  private readonly twRe: Float64Array;
  private readonly twIm: Float64Array;
  private readonly xwRe: Float64Array;
  private readonly xwIm: Float64Array;
  private readonly yRe: Float64Array;
  private readonly yIm: Float64Array;
  private readonly energy: Float64Array;
  private readonly magA: Float64Array;
  private readonly binPower: Float64Array;

  constructor(
    private readonly M: number,
    private readonly Md: number,
    /** Decimated outputs per block. */
    private readonly hopD: number,
    /** Decimated samples in the sync symbol's useful part. */
    private readonly nD: number,
  ) {
    this.half = new FFT(M / 2);
    // a 2048-point transform's worth of passes per job (the first also copies and packs the block)
    this.forwardParts = Math.max(1, M / (2 * JOB_POINTS));
    this.small = new FFT(Md);
    this.bandSplits = Math.max(1, Md / JOB_POINTS);
    this.inBuf = new Float64Array(M);
    this.zRe = new Float64Array(M / 2);
    this.zIm = new Float64Array(M / 2);
    this.twRe = new Float64Array(M / 2);
    this.twIm = new Float64Array(M / 2);
    for (let k = 0; k < M / 2; k++) {
      this.twRe[k] = Math.cos((2 * Math.PI * k) / M);
      this.twIm[k] = -Math.sin((2 * Math.PI * k) / M);
    }
    this.xwRe = new Float64Array(Md);
    this.xwIm = new Float64Array(Md);
    this.yRe = new Float64Array(Md);
    this.yIm = new Float64Array(Md);
    this.energy = new Float64Array(hopD);
    this.magA = new Float64Array(hopD);
    this.binPower = new Float64Array(Md);
  }

  /** FFT bit-reversal slots and butterflies the jobs ran so far. */
  get fftOps(): number {
    return this.half.ops + this.small.ops;
  }

  /** Is the forward FFT still running? */
  get forwarding(): boolean {
    return this.forwardNext < this.forwardParts;
  }

  /** Start the block whose first decimated output is n0 and whose input begins at frame `from`: copy, pack, and run the first part of the forward FFT. */
  begin(source: BlockSource, from: number, n0: number): void {
    const M = this.M;
    const zr = this.zRe;
    const zi = this.zIm;
    const s = this.inBuf;
    this.n0 = n0;
    source.copy(from, from + M, s, 0);
    this.jobValues += M + M / 2;
    // the block's real FFT, as a half-size complex FFT of even + j·odd samples
    for (let m = 0; m < M / 2; m++) {
      zr[m] = s[2 * m]!;
      zi[m] = s[2 * m + 1]!;
    }
    this.forwardNext = 0;
    this.forwardPart();
  }

  forwardPart(): void {
    const n = this.half.passes;
    const p = this.forwardNext++;
    this.half.runPasses(
      this.zRe,
      this.zIm,
      false,
      Math.round((p * n) / this.forwardParts),
      Math.round(((p + 1) * n) / this.forwardParts),
    );
  }

  /**
   * One piece of a band's job. Part 0: x_bp's analytic signal, whose output
   * is the energy of every window [t, t + N) of the block. Parts 1 and 2:
   * pattern A's and B's analytic correlations, whose outputs are |c| and
   * then ρ for both. Piece 0 forms the product spectrum, the last piece
   * reads the output, and every piece runs its share of the inverse FFT.
   * True when this piece wrote the band's ρ for the block.
   */
  bandJob(c: CorrBand, part: number, piece: number): boolean {
    if (piece === 0) {
      const k = c.kernels;
      if (part === 0) {
        this.bandSpectrum(c);
        this.excise(c);
        this.times(k.hRe, k.hIm);
      } else if (part === 1) this.times(k.aRe, k.aIm);
      else this.times(k.bRe, k.bIm);
    }
    const n = this.small.passes;
    this.small.runPasses(
      this.yRe,
      this.yIm,
      true,
      Math.round((piece * n) / this.bandSplits),
      Math.round(((piece + 1) * n) / this.bandSplits),
    );
    if (piece < this.bandSplits - 1) return false;
    if (part === 0) this.energies();
    else if (part === 1) this.magnitudes();
    else {
      this.rhos(c);
      return true;
    }
    return false;
  }

  /** X over the band's window (from the half-size FFT), into xw. */
  private bandSpectrum(c: CorrBand): void {
    const H = this.M / 2;
    const zr = this.zRe;
    const zi = this.zIm;
    this.jobValues += this.Md;
    for (let i = 0; i < this.Md; i++) {
      const k = c.kLo + i;
      const a = k % H;
      const b2 = (H - a) % H;
      const ar = zr[a]!;
      const ai = zi[a]!;
      const br = zr[b2]!;
      const bi = zi[b2]!;
      const er = 0.5 * (ar + br);
      const ei = 0.5 * (ai - bi);
      const or = 0.5 * (ai + bi);
      const oi = 0.5 * (br - ar);
      const kk = k % (2 * H);
      // W^k for k < M/2 from the table; W^(k+M/2) = −W^k
      const sg = kk >= H ? -1 : 1;
      const wr = sg * this.twRe[kk % H]!;
      const wi = sg * this.twIm[kk % H]!;
      this.xwRe[i] = er + wr * or - wi * oi;
      this.xwIm[i] = ei + wr * oi + wi * or;
    }
  }

  /** Zero the window's bins that stand EXCISE times over the median power of the band's bins. */
  private excise(c: CorrBand): void {
    const xr = this.xwRe;
    const xi = this.xwIm;
    const pw = this.binPower;
    const n = c.inHi - c.inLo;
    this.jobValues += n + this.Md;
    for (let i = 0; i < n; i++) {
      const a = xr[c.inLo + i]!;
      const b = xi[c.inLo + i]!;
      pw[i] = a * a + b * b;
    }
    const lim = EXCISE * selectInPlace(pw, n, n >> 1);
    for (let i = 0; i < this.Md; i++) {
      const a = xr[i]!;
      const b = xi[i]!;
      if (a * a + b * b > lim) {
        xr[i] = 0;
        xi[i] = 0;
        this.excised++;
        if (i >= c.inLo && i < c.inHi) c.excisedTo = this.n0 + this.hopD;
      }
    }
  }

  /** y = xw·kernel over the window. */
  private times(kr: Float64Array, ki: Float64Array): void {
    const yr = this.yRe;
    const yi = this.yIm;
    this.jobValues += this.Md;
    for (let i = 0; i < this.Md; i++) {
      const xr = this.xwRe[i]!;
      const xi = this.xwIm[i]!;
      yr[i] = xr * kr[i]! - xi * ki[i]!;
      yi[i] = xr * ki[i]! + xi * kr[i]!;
    }
  }

  /** x_bp's analytic signal (in y) → the energy of every window [t, t + N) of the block. */
  private energies(): void {
    const yr = this.yRe;
    const yi = this.yIm;
    const nD = this.nD;
    let e = 0;
    this.jobValues += nD + this.hopD;
    for (let i = 0; i < nD; i++) e += yr[i]! * yr[i]! + yi[i]! * yi[i]!;
    const en = this.energy;
    for (let n = 0; n < this.hopD; n++) {
      en[n] = e;
      const a = n;
      const z = n + nD;
      e +=
        yr[z]! * yr[z]! + yi[z]! * yi[z]! - (yr[a]! * yr[a]! + yi[a]! * yi[a]!);
    }
  }

  /** Pattern A's correlation (in y) → its magnitudes. */
  private magnitudes(): void {
    const yr = this.yRe;
    const yi = this.yIm;
    const mag = this.magA;
    this.jobValues += this.hopD;
    for (let n = 0; n < this.hopD; n++)
      mag[n] = Math.sqrt(yr[n]! * yr[n]! + yi[n]! * yi[n]!);
  }

  /** Pattern B's correlation (in y) → ρ for both patterns. */
  private rhos(c: CorrBand): void {
    const yr = this.yRe;
    const yi = this.yIm;
    // ρ = |c| / (‖x_bp‖·‖template‖), ‖x_bp‖² ≈ (DECIM / 2)·Σ|x_a|² over the decimated window
    const n0 = this.n0;
    const en = this.energy;
    const ma = this.magA;
    this.jobValues += this.hopD;
    for (let n = 0; n < this.hopD; n++) {
      const norm = Math.sqrt((DECIM / 2) * en[n]!) * c.kernels.tNorm;
      const mb = Math.sqrt(yr[n]! * yr[n]! + yi[n]! * yi[n]!);
      const idx = (n0 + n) & RHO_MASK;
      const inv = 1 / Math.max(norm, 1e-30);
      c.rhoA[idx] = ma[n]! * inv;
      c.rhoB[idx] = mb * inv;
    }
  }
}
