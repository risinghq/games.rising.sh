import type { RigLink } from "./rig-link";

/**
 * How long the microphone has been delivering into the live link without a
 * gap (SOUND-DUEL.md "Capture"). Capture counts from the latest of the
 * source's connection, the end of the last gap the worklet reported, and the
 * context last starting to run. All times are on the rig's clock.
 */
export class Capture {
  /** The earliest time gap-free capture counts from, or null (no capture). */
  private okSince: number | null = null;
  private inGap = false;
  private runningSince: number | null = null;

  /** The context isn't running. */
  contextStopped(): void {
    this.runningSince = null;
  }

  /** The context runs; `counted` is whether the rig itself is in "running" (then a run that began unseen counts from now). */
  contextRunning(now: number, counted: boolean): void {
    if (this.runningSince === null && counted) this.runningSince = now;
  }

  /** The rig has just become "running". */
  rigStarted(now: number): void {
    this.runningSince = now;
  }

  /** The microphone is connected to the live link's node: capture counts from now, unless a reported gap is still open. */
  connected(link: RigLink, now: number): void {
    this.pull(link);
    this.okSince = now;
  }

  /** The old worklet's open gap went with it: a new link or transport counts from its connection. */
  linkReplaced(): void {
    this.inGap = false;
  }

  /** The live link closed, or the rig did. */
  ended(): void {
    this.okSince = null;
  }

  /** Read the gaps the worklet reported since the last look. */
  pull(link: RigLink | null): void {
    if (!link || link.isClosed) return;
    const t0 = link.t0;
    for (const g of link.takeGaps()) {
      if (g.ms === 0) this.inGap = true;
      else {
        this.inGap = false;
        const end = t0 + g.at + g.ms;
        this.okSince =
          this.okSince === null ? end : Math.max(this.okSince, end);
      }
    }
  }

  /** Milliseconds of gap-free capture so far; 0 while a gap is open, or the context or the microphone isn't live. */
  okMs(
    now: number,
    link: RigLink | null,
    ctx: AudioContext | null,
    track: MediaStreamTrack | null,
  ): number {
    this.pull(link);
    if (
      this.okSince === null ||
      this.inGap ||
      !ctx ||
      ctx.state !== "running" ||
      this.runningSince === null
    )
      return 0;
    if (!track || track.readyState !== "live" || track.muted) return 0;
    return Math.max(0, now - Math.max(this.okSince, this.runningSince));
  }
}
