import { CAPTURE_OK_MS, RIG_ADVICE, type Rig } from "../../link/rig";

/** What the feed reads of the audio rig (src/link/rig/rig.ts Rig; tests pass a stand-in). */
export type DuelRig = Pick<
  Rig,
  | "state"
  | "failures"
  | "lastError"
  | "micMode"
  | "onLost"
  | "reconnect"
  | "captureOkMs"
>;

export type LinkPhase = "ok" | "lost" | "trying" | "failed" | "settling";

/**
 * The reconnect cover's state. A cover that succeeds stays up ("Listening…")
 * until the rig has had CAPTURE_OK_MS of gap-free capture, as the spec's
 * overlay does. After a failed tap it says why when the rig knows (its
 * lastError), with the lobby's advice for that reason (RIG_ADVICE); a modem
 * that stopped mid-match is a loss like the others, and the tap rebuilds it.
 */
export class ReconnectCover {
  phase: LinkPhase = "ok";

  constructor(private readonly rig: DuelRig | null) {}

  /** Start listening for the modem stopping; returns the way to stop. */
  listen(): () => void {
    if (!this.rig) return () => undefined;
    return this.rig.onLost(() => {
      if (this.phase === "ok" || this.phase === "settling") this.phase = "lost";
    });
  }

  /** Each pump: the rig lost its link, or its capture has been gap-free long enough. */
  watch(): void {
    const rig = this.rig;
    if (!rig) return;
    if (this.phase === "ok" && rig.state === "lost") this.phase = "lost";
    if (this.phase === "settling" && rig.captureOkMs() >= CAPTURE_OK_MS)
      this.phase = "ok";
  }

  /** The cover's tap, or the report's: inside the gesture (rig.reconnect() resumes the audio). `done` runs when the rebuild answers and the page is still open. */
  tap(open: () => boolean, done: () => void): void {
    const rig = this.rig;
    if (
      !rig ||
      this.phase === "ok" ||
      this.phase === "trying" ||
      this.phase === "settling"
    )
      return;
    this.phase = "trying";
    void rig.reconnect().then((ok) => {
      if (!open() || this.phase !== "trying") return;
      this.phase = ok ? "settling" : "failed";
      done();
    });
  }

  /** Failures so far: the cover offers Leave from LEAVE_AFTER_FAILURES. */
  get failures(): number {
    return this.rig?.failures ?? 0;
  }

  /** After a failed tap, why, when the rig knows; null otherwise, and for a context that didn't start (the cover's own words). */
  failedWhy(): string | null {
    const e = this.phase === "failed" ? this.rig?.lastError : null;
    if (!e) return null;
    const advice = RIG_ADVICE[e.reason];
    return advice ? `${e.message}. ${advice}` : `${e.message}.`;
  }
}
