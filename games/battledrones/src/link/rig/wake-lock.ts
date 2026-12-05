import type { RigEnv, WakeLockLike } from "./env";

/** The screen wake lock: asked for once at a time, released with the rig. */
export class WakeLock {
  private lock: WakeLockLike | null = null;
  private asking = false;
  /** The last request was refused. */
  private refused = false;

  /** `isOpen`: the rig still wants the lock (a grant that arrives after it closed is released at once). */
  constructor(
    private readonly env: RigEnv,
    private readonly isOpen: () => boolean,
  ) {}

  /** The screen is held awake. */
  get held(): boolean {
    return !!this.lock && !this.lock.released;
  }

  /**
   * The screen can be kept on: there is a wake lock that works (Safari before
   * 16.4 has none, and an iOS Home Screen app before 18.4 one that does
   * nothing: browserEnv leaves it out) and its last request wasn't refused.
   */
  get supported(): boolean {
    return !!this.env.navigator.wakeLock && !this.refused;
  }

  request(): void {
    const wl = this.env.navigator.wakeLock;
    if (!wl || this.asking) return;
    this.asking = true;
    try {
      void wl.request("screen").then(
        (s) => {
          this.asking = false;
          if (!this.isOpen()) {
            void s.release().catch(() => undefined);
            return;
          }
          this.lock = s;
          this.refused = false;
        },
        () => {
          this.asking = false;
          this.refused = true;
        },
      );
    } catch {
      this.asking = false;
      this.refused = true;
    }
  }

  /** Ask again unless the lock is held. */
  renew(): void {
    if (!this.held) this.request();
  }

  release(): void {
    const lock = this.lock;
    this.lock = null;
    if (lock && !lock.released) void lock.release().catch(() => undefined);
  }
}
