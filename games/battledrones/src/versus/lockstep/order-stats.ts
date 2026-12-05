/**
 * What orders cost the player: how many ticks each waited in the queue, and
 * how much real time passed between being drained and being stepped. This
 * phone's own pauses are left out of the real time (see LockstepStatus.orderWait).
 */
export class OrderStats {
  private delaySum = 0;
  private delayCount = 0;
  /** The order wait: when each tick a queued command counts from drained (playClock()). */
  private readonly drainedAt = new Map<number, number>();
  private waitSum = 0;
  private waitCount = 0;
  private waitWorst = 0;
  /** This phone's pauses so far (ms, the link's clock), and when the one in force began. */
  private pausedMs = 0;
  private pausedAt = 0;
  private paused = false;

  constructor(private readonly now: () => number) {}

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) this.pausedAt = this.now();
    else this.pausedMs += this.now() - this.pausedAt;
  }

  /** The link's clock with this phone's pauses taken out. */
  playClock(): number {
    return (
      this.now() -
      this.pausedMs -
      (this.paused ? this.now() - this.pausedAt : 0)
    );
  }

  /** Commands were drained at `tick`: the order wait counts from here (enqueue stamps what it queues with this tick). */
  drained(tick: number): void {
    this.drainedAt.set(tick, this.playClock());
  }

  /** A command queued at `queuedAt` was sealed into turn `turn`; the time it counts from. */
  sealed(turn: number, queuedAt: number): number {
    this.delaySum += turn - queuedAt;
    this.delayCount++;
    return this.drainedAt.get(queuedAt) ?? this.playClock();
  }

  /** Drop the drain times no queued command counts from any more (ticks go in ascending). */
  forgetBefore(oldestQueuedAt: number): void {
    for (const t of this.drainedAt.keys())
      if (t < oldestQueuedAt) this.drainedAt.delete(t);
  }

  /** A turn whose commands were drained at `drainedAt` has been stepped. */
  stepped(drainedAt: readonly number[]): void {
    const now = this.playClock();
    for (const at of drainedAt) {
      const wait = Math.max(0, now - at);
      this.waitSum += wait;
      this.waitCount++;
      this.waitWorst = Math.max(this.waitWorst, wait);
    }
  }

  /** Mean ticks from an order being drained to the turn it was sealed in; null before any. */
  meanDelay(): number | null {
    return this.delayCount ? this.delaySum / this.delayCount : null;
  }

  wait(): { meanMs: number; worstMs: number } | null {
    return this.waitCount
      ? { meanMs: this.waitSum / this.waitCount, worstMs: this.waitWorst }
      : null;
  }
}
