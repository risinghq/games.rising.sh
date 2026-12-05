import type { LobbyFrame } from "./frame";

/** Retired peer nonces remembered. */
const RETIRED_KEPT = 8;
/** A phone that hears this phone takes over from the peer once this many of its packets (distinct pings) are heard with nothing live from the peer in between. */
const TAKEOVER_FRAMES = 3;
/** The peer counts as there while a newest frame of it that hears this phone came within this long; a nonce this phone left may come back only after the peer it took has been silent this long. */
const PEER_LIVE_MS = 2000;

/** What a lobby frame's nonce means for the seat. */
export type Meeting =
  /** The peer's own frame. */
  | "same"
  /** Another phone, a recording, or a nonce left behind: no peer. */
  | "ignore"
  /** A GO from a phone that isn't the peer: the pairing fails. */
  | "fail"
  /** The seat is empty, or its peer has not heard this phone: this nonce takes it. */
  | "adopt"
  /** The peer's next incarnation: it takes the seat from a peer that hears this phone. */
  | "takeover";

/**
 * Who this phone's peer is. The seat holds the peer's nonce, whether it hears
 * this phone, when it was last live, the nonces this phone left, and a phone
 * that is challenging for the seat.
 */
export class PeerSeat {
  /** The peer's nonce, from its HELLO (0: none). */
  nonce = 0;
  hearsMe = false;
  private liveAt = -Infinity;
  private readonly retired: number[] = [];
  /** A phone that hears this phone, not the peer, and the pings of its packets heard since the peer's last live frame. */
  private challenger: { nonce: number; pings: number[] } | null = null;

  /** The peer is there: a newest frame of it that hears this phone came within PEER_LIVE_MS. */
  isLive(at: number): boolean {
    return this.nonce !== 0 && this.hearsMe && at - this.liveAt < PEER_LIVE_MS;
  }

  /** A pairing under way: a peer that hears this phone. */
  get paired(): boolean {
    return this.nonce !== 0 && this.hearsMe;
  }

  /**
   * Decide what a frame's sender is to this phone (`mine`: this phone's nonce).
   * A peer that hears this phone has something agreed to lose: only a phone that
   * hears this phone can take over (the peer's next incarnation, which alone knows
   * this phone's nonce), and only after TAKEOVER_FRAMES of its packets with nothing
   * live from the peer. A peer that doesn't hear this phone yet has nothing agreed:
   * the newest voice takes over, so two phones that each first caught a recording
   * still find each other.
   */
  meet(
    f: Pick<LobbyFrame, "nonce" | "heard" | "go" | "ping">,
    mine: number,
    at: number,
  ): Meeting {
    if (f.nonce === this.nonce) return "same";
    const left = this.retired.indexOf(f.nonce);
    if (!this.paired) return left >= 0 ? "ignore" : "adopt";
    if (f.heard !== mine) return "ignore";
    // (a nonce this phone left stays out while the peer it took is there)
    if (left >= 0 && this.isLive(at)) return "ignore";
    if (f.go) return "fail";
    return this.challenge(f) ? "takeover" : "ignore";
  }

  private challenge(f: Pick<LobbyFrame, "nonce" | "ping">): boolean {
    let c = this.challenger;
    if (c?.nonce !== f.nonce)
      c = this.challenger = { nonce: f.nonce, pings: [] };
    if (!c.pings.includes(f.ping)) c.pings.push(f.ping);
    return c.pings.length >= TAKEOVER_FRAMES;
  }

  /** The peer's nonce is left behind and stays out; `next`, the nonce taking its seat, is let back in. */
  leave(next: number | null): void {
    if (next !== null) {
      const at = this.retired.indexOf(next);
      if (at >= 0) this.retired.splice(at, 1);
    }
    if (this.nonce !== 0) {
      this.retired.push(this.nonce);
      if (this.retired.length > RETIRED_KEPT) this.retired.shift();
    }
  }

  adopt(nonce: number): void {
    this.nonce = nonce;
  }

  /** The peer's newest frame that hears this phone arrived: the peer is there, and a challenger's count starts over. */
  live(at: number): void {
    this.liveAt = at;
    this.challenger = null;
  }

  /** Forget the peer; the nonces left behind stay out. */
  clear(): void {
    this.nonce = 0;
    this.hearsMe = false;
    this.liveAt = -Infinity;
    this.challenger = null;
  }

  /** This phone's new nonce tells the peer's next incarnation apart now. */
  forgetRetired(): void {
    this.retired.length = 0;
  }
}
