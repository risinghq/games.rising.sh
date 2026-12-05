/**
 * How fast the rotation may run and how fast the game should: the slack gate
 * (how many segments the peer can afford), the packet period, and the speed
 * trim. The reasoning and the measurements are in lockstep.ts's header.
 */

/**
 * Segments of unacknowledged turns at most (SOUND-DUEL.md "K"): rotation adds
 * up to K − 1 packets to the time the newest turn waits for the air. This is
 * the cap; the slack gate decides how many it can afford.
 */
export const segmentsFor = (delay: number): number =>
  Math.max(1, Math.min(4, delay - 2));
/** The slack gate looks at the lowest slack the peer reported in this many of its newest frames. */
export const SLACK_FRAMES = 16;
/** Ticks of slack the gate keeps in hand beyond the rotation it allows. */
const SLACK_SPARE = 1;
/** Until setPacketMs, the packet period is the shortest gap between the arrivals of this many newest game frames. */
const ARRIVALS_KEPT = 8;
/** The packet period starving() assumes before setPacketMs or the peer's arrivals give one (robust mode's, the longer). */
export const ROBUST_PERIOD = 200;
/** Frame lists remembered for slot() (a few a tick, a packet's worth or so; more only while nothing reports slots). */
const HANDED_KEPT = 32;

export class Pacing {
  /** The peer's slack from its newest frames (the slack gate), and when they arrived (the packet period until setPacketMs). */
  private readonly slacks: number[] = [];
  private readonly arrivals: number[] = [];
  /** This phone's own transmit period (setPacketMs); null: not given yet. */
  private packetMs: number | null = null;
  /** When this phone last had more than one segment open, on the link's clock. */
  private rotatedAt = -Infinity;
  /** The peer stalled during a rotation or just after one: no new segment is started for the rest of the match. */
  private rotationOff = false;
  /**
   * The slack each frame list frames() handed out reported (ack + tickLag as
   * written), and when, back to the one the newest packet carried; and that
   * packet's (null before slot() says one went out): what speed() compares.
   */
  private readonly handed: { at: number; slack: number }[] = [];
  private airSlack: number | null = null;

  /** A game frame from the peer arrived at `at`, reporting `slack` (ack + tickLag). */
  hear(slack: number, paused: boolean, at: number): void {
    // (a paused peer's slack only grows until this phone stalls: it says nothing of what the peer keeps once it plays on)
    if (paused) this.restart();
    else {
      this.slacks.push(slack);
      if (this.slacks.length > SLACK_FRAMES) this.slacks.shift();
    }
    this.arrivals.push(at);
    if (this.arrivals.length > ARRIVALS_KEPT) this.arrivals.shift();
  }

  /**
   * A stall in the peer during a rotation, or within 2D ticks of one (a turn's
   * input delay and its trip), ends rotation for the match: the gate can't see
   * loss coming, and in rotation a lost packet costs the newest turns a whole
   * rotation. `rotating`: this phone has more than one segment open;
   * `peerStalled`: the peer stalled while this phone was playing.
   */
  watchRotation(
    rotating: boolean,
    peerStalled: boolean,
    at: number,
    delay: number,
  ): void {
    if (rotating) this.rotatedAt = at;
    if (peerStalled && at - this.rotatedAt <= 2 * delay * 100)
      this.rotationOff = true;
  }

  /** Start the slack gate's window over: the peer's slack heard so far no longer says what it will have. */
  restart(): void {
    this.slacks.length = 0;
  }

  /**
   * This phone's own transmit period in ms (100 fast, 200 robust). A new
   * period starts the window over: the slack the peer reported of the other
   * mode's packets says nothing of what it will have now.
   */
  setPacketMs(ms: number): void {
    if (!(ms > 0) || !Number.isFinite(ms))
      throw new RangeError(`packet period ${ms} ms`);
    if (ms === this.packetMs) return;
    this.packetMs = ms;
    this.restart();
  }

  /**
   * The packet period of this phone's rotation: its own transmit period, as
   * setPacketMs gave it. Before that, the shortest gap between the peer's
   * newest arrivals (null before two), which is the same while both phones
   * run the mode the pairing started them in, and no longer once either
   * adapts its own: a phone sending robust to a fast peer would read 100 ms,
   * open twice the extra segments its slack affords and send the oldest
   * segment alone before its rotation could have brought it, and one sending
   * fast to a robust peer would read 200 ms and open half of them.
   */
  period(): number | null {
    if (this.packetMs !== null) return this.packetMs;
    let gap = Infinity;
    for (let i = 1; i < this.arrivals.length; i++) {
      const d = this.arrivals[i]! - this.arrivals[i - 1]!;
      if (d > 0) gap = Math.min(gap, d);
    }
    return gap === Infinity ? null : gap;
  }

  /**
   * The slack gate: how many segments the rotation can afford now, at most
   * `segmentsMax` (K). The newest turns ride the newest segment, which goes
   * out once a rotation, so each segment beyond the first can hold them back
   * a packet longer. The peer's slack (the turns of this phone's it holds
   * beyond the tick it is on) is how early they arrive, so another segment is
   * affordable while the lowest slack it reported in its last SLACK_FRAMES
   * frames covers one more packet per extra segment, with SLACK_SPARE ticks
   * to spare, at this phone's own packet period; none yet: one segment.
   *
   * Only a full window counts (restart says when it starts over): the peer's
   * slack runs high while it is behind this phone, which it is at the start
   * of the match, while either phone is paused or this one is stalled, and
   * for seconds after, while the speed trim lets it catch up.
   */
  affordable(segmentsMax: number): number {
    const P = this.period();
    if (this.rotationOff || this.slacks.length < SLACK_FRAMES || P === null)
      return 1;
    const slack = Math.min(...this.slacks);
    return Math.max(
      1,
      Math.min(segmentsMax, 1 + Math.floor(((slack - SLACK_SPARE) * 100) / P)),
    );
  }

  /** A frame list went out of frames() at `at`, saying `slack`. */
  handedOut(at: number, slack: number): void {
    this.handed.push({ at, slack });
    if (this.handed.length > HANDED_KEPT) this.handed.shift();
  }

  /**
   * A packet started at `at` (the link's slots(), this lockstep's clock): it
   * carried the frames last handed out before then, and speed() now compares
   * the slack they said with the peer's.
   */
  slot(at: number): void {
    const h = this.handed;
    let i = -1;
    while (i + 1 < h.length && h[i + 1]!.at < at) i++;
    if (i < 0) return;
    this.airSlack = h[i]!.slack;
    // (the older lists can't go out again)
    h.splice(0, i);
  }

  /**
   * Game speed: the slack trim, clamp(1 + 0.02 × (slack − peerSlack), 0.9,
   * 1.1), with this phone's slack as its newest packet said it (`liveSlack`
   * until slot() reports one): like with like, so the two phones' speeds sum
   * to 2 on average.
   */
  speed(liveSlack: number, peerSlack: number): number {
    const slack = this.airSlack ?? liveSlack;
    return Math.max(0.9, Math.min(1.1, 1 + 0.02 * (slack - peerSlack)));
  }
}
