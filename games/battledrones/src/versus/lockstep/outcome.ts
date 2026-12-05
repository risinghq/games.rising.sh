import type { Decision, DesyncReason, EndCheck } from "./types";
import { END_CHECK_MS, unwrap16, type EndState, type GameFrame } from "./wire";

/**
 * How the match ended, on this phone and on the peer's: decided, left or
 * desynced, and the end check that compares the two phones' decisions. A
 * method that changes this phone's end returns true, so the caller can wake
 * the frames and end a stall.
 */
export class Outcome {
  state: EndState = "playing";
  decision: (Decision & { tick: number; trail: number }) | null = null;
  check: EndCheck = "pending";
  desyncReason: DesyncReason | null = null;
  peerState: EndState = "playing";
  peerReport: { tick: number; trail16: number } | null = null;
  private decidedAt = 0;

  constructor(private readonly now: () => number) {}

  /** The match is over here: this phone's world is decided, it left or desynced, or the peer left or desynced. */
  over(): boolean {
    return (
      this.state !== "playing" ||
      this.peerState === "left" ||
      this.peerState === "desync"
    );
  }

  private closed(): boolean {
    return this.state === "left" || this.state === "desync";
  }

  /** This phone's world has a winner after stepping `tick`. */
  decide(d: Decision, tick: number, trail: number): boolean {
    if (this.state !== "playing") return false;
    this.decision = {
      winner: d.winner,
      resigned: d.resigned ?? null,
      tick,
      trail,
    };
    this.decidedAt = this.now();
    this.state = "decided";
    return true;
  }

  leave(): boolean {
    if (this.closed()) return false;
    this.state = "left";
    return true;
  }

  desync(reason: DesyncReason): boolean {
    if (this.closed()) return false;
    this.state = "desync";
    this.desyncReason = reason;
    // (a decided phone's report says so, rather than "Checking sync…" and then "Not verified")
    if (this.decision && this.check === "pending") this.check = "mismatch";
    return true;
  }

  /** The peer's newest frame said it ended: left or desynced (the first of the two stands). */
  peerEnded(end: "left" | "desync"): void {
    if (this.peerState !== "left" && this.peerState !== "desync")
      this.peerState = end;
  }

  /** The peer's newest frame said its world is decided, with its report once it carries one; `tick` is this phone's. */
  peerDecided(f: GameFrame, tick: number): void {
    if (this.peerState === "playing") this.peerState = "decided";
    if (!this.peerReport && f.endReport)
      this.peerReport = {
        tick: unwrap16(f.endReport.tick16, tick),
        trail16: f.endReport.trail16,
      };
  }

  /** Compare the peer's end report with this phone's end, once both are in (or once this phone has stepped past it). True: a mismatch desynced this phone. */
  verify(tick: number): boolean {
    this.expire();
    const r = this.peerReport;
    if (!r || this.check !== "pending" || this.closed()) return false;
    if (this.decision) {
      const ok =
        r.tick === this.decision.tick &&
        (this.decision.trail & 0xffff) === r.trail16;
      this.check = ok ? "ok" : "mismatch";
      return !ok && this.desync("end");
    }
    if (r.tick < tick) {
      // the peer was decided at a tick this phone stepped without a decision
      this.check = "mismatch";
      return this.desync("end");
    }
    return false;
  }

  /** No reply to the end check for END_CHECK_MS: "unverified". */
  expire(): void {
    if (
      this.decision &&
      this.check === "pending" &&
      this.now() - this.decidedAt >= END_CHECK_MS
    )
      this.check = "unverified";
  }
}
