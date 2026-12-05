/**
 * What a phone knows of the air between the two: when its packets start, the
 * peer's pings and the echo of them, and the round trips they give. Round trips
 * survive a pairing's restarts; the echo and what "on time" is start over with
 * each new peer nonce (it may be another phone, on another clock).
 */
import { HOLD_NONE } from "./frame";
import { RTT_KEPT } from "./rules";
import { median, pushKept } from "./samples";

/** The packet period assumed before two slots have been seen (a robust packet, high plan). */
const PERIOD_GUESS_MS = 200;
/** Slot starts kept, for the period. */
const SLOTS_KEPT = 6;
/**
 * An echo of a ping this phone sent longer ago than this is garbage. Up to it,
 * the newest packet stamped with that value is the right one unless a later
 * packet took the same value: at a steady 200 ms a packet that takes 12.8 s
 * (the ping advances 20 a packet); a superframe's sync can bring a value back
 * after 2.56 s, but round trips over the air are far shorter than that.
 */
const ECHO_MAX_AGE_MS = 10_000;
/** Ping values wrap after this long. */
const PING_WRAP_MS = 2560;
/** A frame is on time when its (arrival − ping) is within this of the median of the peer's last frames' (a superframe's sync makes one prediction in ten 50 ms early). */
const ON_TIME_MS = 150;
/** The peer's last frames whose (arrival − ping) set what "on time" is. */
const OFFSETS_KEPT = 7;
/** `hold`'s unit (ms): a round trip read this far below zero is rounding, not garbage. */
const HOLD_UNIT_MS = 10;

/** x folded into (−1280, 1280] ms: a difference of two times known only mod the ping's wrap. */
const wrapDiff = (x: number): number => {
  const h = PING_WRAP_MS / 2;
  return ((((x + h) % PING_WRAP_MS) + PING_WRAP_MS) % PING_WRAP_MS) - h;
};

export class LinkTiming {
  private readonly slots: number[] = [];
  /** When each ping value last went out (a slot's start), NaN: never. */
  private readonly sentAt = new Float64Array(256).fill(NaN);
  /** The ping of the newest frame built, until a slot has carried it. */
  private uncarried: number | null = null;
  /** The newest peer ping heard, and when (cleared with each new peer nonce). */
  private echo: { ping: number; at: number } | null = null;
  /** The (arrival − 10 × ping) of the peer's last pings, each at its first arrival, mod the ping's wrap. */
  private readonly offsets: number[] = [];
  /** When each peer ping value first arrived (NaN: not lately). */
  private readonly seenAt = new Float64Array(256).fill(NaN);
  private readonly rtts: number[] = [];

  /** A packet started at `at`, carrying the newest frame built. */
  slot(at: number): void {
    pushKept(this.slots, at, SLOTS_KEPT);
    if (this.uncarried === null) return;
    // (the first packet that carries a ping is the one the peer's echo times: a repeat doesn't move it)
    this.sentAt[this.uncarried] = at;
    this.uncarried = null;
  }

  /** The start of the packet the next frame rides: the last slot plus the period, or later if that has passed. */
  nextStart(now: number): number {
    const n = this.slots.length;
    if (!n) return now;
    const gaps: number[] = [];
    for (let i = 1; i < n; i++) gaps.push(this.slots[i]! - this.slots[i - 1]!);
    const m = median(gaps);
    const period = m !== null && m > 0 ? m : PERIOD_GUESS_MS;
    const last = this.slots[n - 1]!;
    return last + period * Math.max(1, Math.ceil((now - last) / period));
  }

  /** The ping a frame starting at `start` carries; the slot that sends it times it. */
  stampFrame(start: number): { ping: number; echo: number; hold: number } {
    const ping = Math.floor(start / 10) & 255;
    this.uncarried = ping;
    return {
      ping,
      echo: this.echo?.ping ?? 0,
      hold: this.echo
        ? Math.max(
            0,
            Math.min(HOLD_NONE, Math.round((start - this.echo.at) / 10)),
          )
        : HOLD_NONE,
    };
  }

  /** Another nonce may be another phone, with another clock. */
  forgetPeerClock(): void {
    this.echo = null;
    this.offsets.length = 0;
    this.seenAt.fill(NaN);
  }

  /**
   * Is this the newest frame heard from the peer? It must be on time: its
   * arrival minus its ping (the sender's packet start) is within 150 ms of
   * the median of the peer's last frames', which a frame replayed late, or
   * one that rode a later packet than its stamp says, is not. And its ping
   * must be ahead of the echo's, unwrapped by the time between their
   * arrivals (so a long outage can't make a new frame look old): a duplicate
   * or an older frame delivered late is not. The newest becomes the echo.
   */
  hearPing(ping: number, at: number): boolean {
    const o = wrapDiff(at - 10 * ping);
    const m = median(this.offsets.map((x) => wrapDiff(x - o)));
    // (only a ping's first arrival says what on time is: replays and repeats of it would outvote the real frames)
    const seen = this.seenAt[ping]!;
    if (Number.isNaN(seen) || at - seen >= PING_WRAP_MS) {
      this.seenAt[ping] = at;
      pushKept(this.offsets, o, OFFSETS_KEPT);
    }
    if (m !== null && Math.abs(m) > ON_TIME_MS) return false;
    const e = this.echo;
    if (e) {
      const d = (ping - e.ping) & 255;
      if (d + 256 * Math.round(((at - e.at) / 10 - d) / 256) < 1) return false;
    }
    this.echo = { ping, at };
    return true;
  }

  /** rtt = now − pingSentAt(echo) − hold, from a frame that hears this phone. */
  roundTrip(echo: number, hold: number, at: number): void {
    if (hold >= HOLD_NONE) return;
    const sent = this.sentAt[echo]!;
    if (Number.isNaN(sent) || at - sent > ECHO_MAX_AGE_MS) return;
    const rtt = at - sent - 10 * hold;
    // (hold is rounded to 10 ms, so a round trip near zero — a relay, a loop with no latency — can read up to 5 ms
    // below it: at some phases every one does, and the host would never get the round trips it needs)
    if (rtt >= -HOLD_UNIT_MS) pushKept(this.rtts, Math.max(0, rtt), RTT_KEPT);
  }

  get rttCount(): number {
    return this.rtts.length;
  }

  rttMedian(): number | null {
    return median(this.rtts);
  }

  rttSamples(): number[] {
    return this.rtts.slice();
  }
}
