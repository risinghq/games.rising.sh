import { bandpassFir } from "../dsp";
import type { Timing } from "../params";
import type { BandTables } from "../tables";
import type { ModemMode } from "../../transport";
import { CorrBand, DECIM, RHO_MASK, RHO_SIZE } from "./band";
import { CandidateQueue, type Recorr } from "./candidates";
import { BlockCorrelator, type BlockSource } from "./correlator";
import { findIn, recorrelate } from "./lookup";

/** The input ring the search reads blocks from. */
interface SyncRing extends BlockSource {
  silent(from: number, to: number): boolean;
  end: number;
  oldest(): number;
}

/** How many self-monitor windows can be wanted at once. */
const MONITOR_SLOTS = 4;

/**
 * Schedules the correlator: which bands to search, which block comes next,
 * and which job of that block runs at each call. The FFT work is the
 * BlockCorrelator's, the ρ history the CorrBand's.
 */
export class SyncSearch {
  readonly corr = new Map<string, CorrBand>();
  /** Correlation values compared by recorrelate() and findIn() so far (counted rather than timed). */
  lookups = 0;
  readonly M: number;
  readonly Md: number;
  /** Input samples (a multiple of DECIM) and decimated outputs per block. */
  readonly hop: number;
  readonly hopD: number;
  /** ±45 ms (the candidate must be the maximum: see index.ts), 15 ms (first-path look-back), ±5 ms (re-correlation), in decimated samples. */
  readonly W: number;
  readonly F: number;
  readonly R: number;
  readonly candidates = new CandidateQueue(8);
  /** Half the band-pass length: x_bp at t needs x up to t + Dh. */
  private readonly Dh: number;
  private readonly correlator: BlockCorrelator;
  /** Values visited outside the correlator: silent blocks and the detector. */
  private bookkeepingValues = 0;
  /** Bands searched for candidates, and the self-monitor's band (searched only where asked). */
  private main: CorrBand[] = [];
  private mon: CorrBand | null = null;
  /** The block in progress: its first decimated output, its band list and the next job. */
  private n0 = 0;
  private started = false;
  private readonly blockBands: CorrBand[];
  private blockCount = 0;
  private stage = -1;
  /** Self-monitor windows wanted, in decimated indices [from, to). */
  private readonly monFrom = new Float64Array(MONITOR_SLOTS).fill(-1);
  private readonly monTo = new Float64Array(MONITOR_SLOTS).fill(-1);

  constructor(t: Timing, tables: Map<string, BandTables>) {
    let L = 2 * Math.round((3.3 * t.sr) / 2000) + 1;
    if (L < 31) L = 31;
    let M = 1024;
    while (M < 2 * t.N + L) M *= 2;
    this.M = M;
    this.Md = M / DECIM;
    this.Dh = (L - 1) / 2;
    this.hop = DECIM * Math.floor((M - t.N - L + 1) / DECIM);
    this.hopD = this.hop / DECIM;
    const nD = t.N / DECIM;
    this.W = Math.round((0.045 * t.sr) / DECIM);
    this.F = Math.round((0.015 * t.sr) / DECIM);
    this.R = Math.round((0.005 * t.sr) / DECIM);
    if (!Number.isInteger(nD)) throw new Error("the useful symbol must be a multiple of the decimation");
    for (const [key, tb] of tables) {
      const h = bandpassFir(t.sr, tb.band.loHz - 500, tb.band.hiHz + 500, L, 60);
      this.corr.set(key, new CorrBand(t, tb, M, this.Md, h));
    }
    this.correlator = new BlockCorrelator(M, this.Md, this.hopD, nD);
    const any = this.corr.values().next().value;
    if (!any) throw new Error("no band to search at this rate");
    this.blockBands = [any, any, any];
  }

  /** Values the job loops (block packing, spectra, kernel products, outputs, detector) visited so far. */
  get jobValues(): number {
    return this.correlator.jobValues + this.bookkeepingValues;
  }

  /** FFT bit-reversal slots and butterflies the jobs ran so far. */
  get fftOps(): number {
    return this.correlator.fftOps;
  }

  /** Correlator bins zeroed as narrowband interference, in all. */
  get excised(): number {
    return this.correlator.excised;
  }

  /** Search these bands (and compute the monitor's band where asked) from input frame `at` on. */
  setBands(main: CorrBand[], mon: CorrBand | null, at: number): void {
    for (const c of main) if (!this.main.includes(c)) c.reset(Math.ceil(at / DECIM));
    if (mon && mon !== this.mon && !main.includes(mon)) mon.reset(Math.ceil(at / DECIM));
    this.main = main;
    this.mon = mon;
    this.candidates.clear();
    // the block in progress is dropped; the next starts where its first output would have been
    if (this.started) {
      this.stage = -1;
      this.n0 = Math.max(this.n0, Math.ceil(at / DECIM));
      for (const c of main) if (c.done < this.n0) c.reset(this.n0);
    }
  }

  /** Start over from whatever the input ring holds (its frame counter was reset). */
  restart(): void {
    this.started = false;
    this.stage = -1;
    this.candidates.clear();
  }

  /** Where ρ is known up to for this band (decimated, exclusive). */
  doneUntil(c: CorrBand): number {
    return c.done;
  }

  /** Ask for the monitor band's ρ over input frames [from, to). */
  wantMonitor(from: number, to: number): void {
    let slot = 0;
    for (let i = 0; i < MONITOR_SLOTS; i++) if (this.monTo[i]! < this.monTo[slot]!) slot = i;
    this.monFrom[slot] = Math.floor(from / DECIM);
    this.monTo[slot] = Math.ceil(to / DECIM) + 1;
  }

  /** Is a job ready to run (input for the next block has arrived, or one is under way)? */
  ready(ringEnd: number, ringOldest: number): boolean {
    if (this.stage >= 0) return true;
    if (!this.started) {
      this.restartAt(Math.ceil((ringOldest + this.Dh) / DECIM));
      this.started = true;
    }
    return ringEnd >= this.n0 * DECIM - this.Dh + this.M;
  }

  /** Run one job (one FFT). False when there was nothing to do. */
  runJob(ring: SyncRing): boolean {
    if (!this.ready(ring.end, ring.oldest())) return false;
    if (this.stage < 0) return this.startBlock(ring);
    if (this.correlator.forwarding) {
      this.correlator.forwardPart();
      return true;
    }
    // per band: x_bp's energy, then A, then B, each in bandSplits pieces
    const splits = this.correlator.bandSplits;
    const per = 3 * splits;
    const sub = this.stage % per;
    const band = this.blockBands[Math.floor(this.stage / per)]!;
    if (this.correlator.bandJob(band, Math.floor(sub / splits), sub % splits)) this.finishBand(band, false);
    this.stage++;
    if (this.stage >= per * this.blockCount) {
      this.stage = -1;
      this.n0 += this.hopD;
    }
    return true;
  }

  /** The maximum of ρ within ±5 ms of an expected sync (useful start e, input frames): its first path and mode. False until ρ is known past the window. */
  recorrelate(c: CorrBand, e: number, out: Recorr): boolean {
    if (!recorrelate(c, e, this.R, this.F, out)) return false;
    this.lookups += 2 * this.R + 1;
    return true;
  }

  /** The maximum of one pattern's ρ over input frames [from, to), for the self-monitor. */
  findIn(c: CorrBand, mode: ModemMode, from: number, to: number, out: Recorr): boolean {
    if (!findIn(c, mode, from, to, this.F, out)) return false;
    this.lookups += Math.max(0, Math.floor(to / DECIM) - Math.ceil(from / DECIM));
    return true;
  }

  /** Begin searching at decimated index n0: every band's history starts there. */
  private restartAt(n0: number): void {
    this.n0 = n0;
    for (let i = 0; i < this.main.length; i++) this.main[i]!.reset(n0);
    if (this.mon) this.mon.reset(n0);
  }

  /** Pick the next block's bands and run its forward FFT. False when the block was skipped. */
  private startBlock(ring: SyncRing): boolean {
    const b = this.n0 * DECIM - this.Dh;
    if (b < ring.oldest()) {
      // fell behind the ring (a long stall): skip ahead
      this.restartAt(Math.ceil((ring.end - this.M + this.Dh) / DECIM));
      return false;
    }
    this.blockCount = 0;
    for (let i = 0; i < this.main.length; i++) this.blockBands[this.blockCount++] = this.main[i]!;
    if (this.mon && !this.main.includes(this.mon) && this.monWanted(this.n0, this.n0 + this.hopD)) this.blockBands[this.blockCount++] = this.mon;
    if (ring.silent(b, b + this.M)) {
      for (let i = 0; i < this.blockCount; i++) this.finishBand(this.blockBands[i]!, true);
      this.n0 += this.hopD;
      return false;
    }
    this.correlator.begin(ring, b, this.n0);
    this.stage = 0;
    return true;
  }

  private monWanted(n0: number, n1: number): boolean {
    for (let i = 0; i < MONITOR_SLOTS; i++) {
      if (this.monTo[i]! < 0) continue;
      if (this.monFrom[i]! < n1 && this.monTo[i]! > n0) return true;
    }
    return false;
  }

  /** The block's ρ is in the band's history (or the block was silent, so ρ is 0): extend what is known and feed the detector. */
  private finishBand(c: CorrBand, silent: boolean): void {
    const n0 = this.n0;
    const n1 = n0 + this.hopD;
    this.bookkeepingValues += this.hopD;
    if (silent) {
      for (let n = n0; n < n1; n++) {
        c.rhoA[n & RHO_MASK] = 0;
        c.rhoB[n & RHO_MASK] = 0;
      }
    }
    if (c.done < n0 || c.from > n0) c.reset(n0);
    c.done = n1;
    if (c.done - c.from > RHO_SIZE - 1) c.from = c.done - (RHO_SIZE - 1);
    if (this.main.includes(c)) c.detect(n0, n1, this.W, this.F, this.candidates);
  }
}
