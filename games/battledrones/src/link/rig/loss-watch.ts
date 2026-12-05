import type { LostReason } from "./errors";
import { MUTED_MS, NOT_RUNNING_MS, RECOVERED_MS } from "./timing";

/** What the watch sees at one look. */
export interface RigSighting {
  now: number;
  modemStopped: boolean;
  track: MediaStreamTrack | null;
  contextRunning: boolean;
  devicesChanged: boolean;
}

/**
 * Decides when the link's audio is lost, and tells the subscribers once per
 * loss. It holds the timers that make a muted track or a stopped context a
 * loss only after a while, and the memory of the last reconnect that seemed
 * to work.
 */
export class LossWatch {
  private fns = new Set<(reason: LostReason) => void>();
  private current: LostReason | null = null;
  private mutedSince: number | null = null;
  private notRunningSince: number | null = null;
  /** The last reconnect that worked, until the link has held RECOVERED_MS: when (rig clock), and the failures before it. */
  private recovered: { at: number; fails: number } | null = null;

  /** The current loss, while lost. */
  get reason(): LostReason | null {
    return this.current;
  }

  subscribe(fn: (reason: LostReason) => void): () => void {
    this.fns.add(fn);
    return () => this.fns.delete(fn);
  }

  /** The loss at this look, or null. A stopped modem hears and sends nothing: it counts at once. */
  verdict(s: RigSighting): LostReason | null {
    if (s.modemStopped) return "modem";
    const track = s.track;
    if (!track || track.readyState === "ended") return "track-ended";
    if (track.muted) {
      this.mutedSince ??= s.now;
      if (s.now - this.mutedSince > MUTED_MS) return "track-muted";
    } else this.mutedSince = null;
    if (!s.contextRunning) {
      this.notRunningSince ??= s.now;
      if (s.now - this.notRunningSince > NOT_RUNNING_MS) return "context";
    } else this.notRunningSince = null;
    return s.devicesChanged ? "devicechange" : null;
  }

  /** Back from the background: a dead track or a context that isn't running needs the overlay now. */
  verdictOnVisible(
    track: MediaStreamTrack | null,
    contextRunning: boolean,
  ): LostReason | null {
    if (!track || track.readyState === "ended") return "track-ended";
    return contextRunning ? null : "context";
  }

  /**
   * Record a loss and tell the subscribers. Returns the failure count to
   * keep when the link was lost again right after a reconnect that seemed to
   * work (that tap failed after all), else null.
   */
  lose(reason: LostReason, now: number): number | null {
    const recovered = this.recovered;
    const failsAfter =
      recovered && now - recovered.at < RECOVERED_MS
        ? recovered.fails + 1
        : null;
    this.recovered = null;
    this.current = reason;
    for (const fn of [...this.fns]) fn(reason);
    return failsAfter;
  }

  /** A reconnect worked: the loss is over, and the link must hold RECOVERED_MS to keep it so. */
  recoveredAt(now: number, failsBefore: number): void {
    this.recovered = { at: now, fails: failsBefore };
    this.current = null;
    this.mutedSince = null;
    this.notRunningSince = null;
  }
}
