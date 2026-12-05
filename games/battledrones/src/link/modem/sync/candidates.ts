import type { ModemMode } from "../../transport";
import type { CorrBand } from "./band";

export interface Candidate {
  corr: CorrBand;
  /** First-path estimate of the sync's useful start (input frame, fractional). */
  t: number;
  mode: ModemMode;
  rho: number;
}

/** A sync re-correlation's result. */
export interface Recorr {
  /** The stronger pattern's ρ at its maximum in the window. */
  rho: number;
  /** First-path timing (input frame), when rho ≥ RHO_KEEP. */
  t: number;
  /** The superframe's mode, when the stronger pattern beat the other by RHO_MARGIN. */
  mode: ModemMode | null;
}

/** A small ring of candidates found by the detectors. */
export class CandidateQueue {
  private readonly items: Candidate[] = [];
  private head = 0;
  private count = 0;

  constructor(size: number) {
    for (let i = 0; i < size; i++)
      this.items.push({
        corr: null as unknown as CorrBand,
        t: 0,
        mode: "robust",
        rho: 0,
      });
  }

  push(corr: CorrBand, t: number, mode: ModemMode, rho: number): void {
    const size = this.items.length;
    const i = (this.head + this.count) % size;
    const c = this.items[i]!;
    c.corr = corr;
    c.t = t;
    c.mode = mode;
    c.rho = rho;
    if (this.count < size) this.count++;
    else this.head = (this.head + 1) % size;
  }

  /** The oldest candidate (valid until the next push), or null. */
  shift(): Candidate | null {
    if (this.count === 0) return null;
    const c = this.items[this.head]!;
    this.head = (this.head + 1) % this.items.length;
    this.count--;
    return c;
  }

  clear(): void {
    this.count = 0;
  }
}
