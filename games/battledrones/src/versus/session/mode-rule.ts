import type { LinkTransport, ModemMode } from "../../link/transport";
import type { LockstepStatus } from "../lockstep";
import { FAST_RXQ } from "../pairing";

/** Nothing heard for longer than this: this phone's receive quality reads 0. */
export const RX_SILENT_MS = 1000;
/** The friend's receive quality of this phone at or below this (under 6 dB) … */
const ROBUST_RXQ = 1;
/** … for this long sends this phone robust. */
export const ROBUST_AFTER_MS = 2000;
/** The friend's game frames arriving with no new acknowledgement for this long (or the round trip and ACK_RTT_SPARE_MS, if longer) sends this phone robust. */
export const ACK_STALL_MS = 1500;
/** Two robust packets (one each way, waiting for its slot) and a margin. */
export const ACK_RTT_SPARE_MS = 500;
/** The friend's receive quality of this phone at or above FAST_RXQ for this long brings it back to fast … */
export const FAST_AFTER_MS = 10_000;
/** … or twice the last wait after a fallback the quality didn't explain, up to this … */
export const FAST_AFTER_MAX_MS = 80_000;
/** … until fast has held this long. */
const FAST_SETTLED_MS = 60_000;
/** A mode holds at least a superframe (41 symbols of 50 ms): the modem changes mode only at one. */
export const SWITCH_HOLD_MS = 2050;
/** The friend's game frames count as arriving while none is further apart than this (and the newest is within it). */
const PEER_GAP_MS = 1000;

/** Why the transmit mode changed: the match began (the starting mode), the friend's receive quality, or no acknowledgements. */
export type ModeReason = "start" | "rxq" | "acks";

export interface ModeSwitch {
  at: number;
  to: ModemMode;
  why: ModeReason;
}

/**
 * This phone's transmit mode during the match: robust when the friend hears
 * it badly or stops acknowledging, back to fast once it hears it well for
 * long enough. It reads what the friend's frames say (its game frames, and
 * its own lobby frames once this phone's match has begun) and sets the mode
 * on the transport.
 *
 * Mode adaptation (SOUND-DUEL.md is silent on it beyond the starting mode).
 * The pairing starts the match in fast mode when both phones heard each other
 * at 12 dB or better (its FAST_RXQ); during the match each phone picks its
 * own transmit mode, from what its friend says of it, so a link that is poor
 * one way only slows that way only. It goes robust when the friend's receive
 * quality of it has read 1 or less (under 6 dB) for 2 s, or when the friend's
 * game frames keep arriving but none has acknowledged anything new for 1.5 s,
 * or for the round trip and half a second where the pairing measured a longer
 * one (its packets aren't getting through, whatever the SNR says; counted from
 * when the friend's frames last started arriving, since right after an outage
 * they still carry the acks of before it). It goes back to fast once the
 * friend's quality of it has read 4 or more (12 dB, FAST_RXQ) for 10 s;
 * after a fallback the quality didn't explain, twice as long as the last time
 * (up to 80 s), until fast has held for a minute. Each wait counts from the
 * switch at the earliest, and a switch holds for at least a superframe
 * (2.05 s), which is when the modem can change mode at all. Every rule needs
 * the friend's frames to be arriving: a link that is silent both ways says
 * nothing about which way or which mode is at fault, and the stall overlays
 * already say "bring the phones closer". Its frames are its game frames, and
 * its own lobby frames while it hasn't begun (loading, or still in GO, not
 * having heard this phone's), whose rxq is the same report; the
 * acknowledgement rule takes game frames only, as a friend that hasn't begun
 * acknowledges nothing. Without the lobby frames, a phone that began in fast
 * while its fast reached no one waited at tick D for ever: its friend, still
 * in GO for want of this phone's GO or a game frame, sent only lobby frames,
 * and they moved no rule.
 *
 * The quality that sends a phone robust is where fast starts to fail, three
 * steps below the one that brings it back. Over RoomLink (pairing.ts
 * FAST_RXQ) fast delivered every packet wherever the receiver reported rxq 3
 * (9 dB) or more, 50–100% at the worst point reporting 2, by room, plan and
 * rate, and 13–50% at 1; robust 97% or more down to 1. A match keeps the D
 * of its starting mode, and robust needs more than fast. A fast start on the
 * high plan gets D = 5 at the room's 75 ms audio path, where robust (both
 * phones, from the start) stalled 0.1–1.0% of a two-minute match (3 of 7
 * rooms over 0.5%), and D = 4 at 50 ms or less, where it stalled 1.5–6.8%;
 * on the low plan it gets 8, where robust stalled 5–7% (it needs about 10).
 * D sized for robust whatever the start would spare a fallback this, at
 * 100 ms more input delay for every fast match on the high plan (pairing.ts
 * delayFor). With the host's signal at the guest dropping to 5.5–8.5 dB 30 s
 * in (1200 ticks, both plans), going robust at rxq 2 rather than 1 changed
 * neither phone's stall by more than 0.2 s, so the threshold stays low.
 *
 * A friend whose newest frame says paused acknowledges nothing that counts
 * against this phone: a hidden page may get no frames and no timers while its
 * link repeats its paused frame, and its lockstep, fed nothing, acknowledges
 * nothing (each 6 s switch away sent its friend robust for 20 s, then 40,
 * before this). A visible friend whose main thread is blocked for longer than
 * the wait looks the same and has no bit to say so: that sends this phone
 * robust (measured: a 2 s long task, robust 1.7 s in, fast again 20 s later).
 * It is left so: such a phone has frozen its own game too, and a longer wait
 * would cost every real one-way failure as much.
 */
export class ModeRule {
  tx: ModemMode;
  switches = 0;
  last: ModeSwitch | null = null;
  private switchedAt = -Infinity;
  private fastSince = -Infinity;
  private fastWait = FAST_AFTER_MS;
  // the newest frame heard, the run of the friend's receive quality of this phone at or below ROBUST_RXQ or at or
  // above FAST_RXQ, since when its game frames have arrived without a long gap, the newest, and when its
  // acknowledgement last moved
  private lastHeardAt = -Infinity;
  private gameSince = -Infinity;
  private lastGameAt = -Infinity;
  private lowSince: number | null = null;
  private highSince: number | null = null;
  private peerAckSeen = -1;
  private peerAckAt = -Infinity;

  constructor(
    private readonly transport: Pick<LinkTransport, "now" | "setMode">,
    initial: ModemMode,
    private readonly enabled: boolean,
    /** The pairing's median round trip (ms), 0 before one. */
    private readonly rttMs: () => number,
  ) {
    this.tx = initial;
  }

  /** The match begins: the link goes to its starting mode. */
  start(mode: ModemMode): void {
    this.switchTo(mode, "start");
  }

  /** A game frame the lockstep took: when the friend's game frames arrive, and what it says of this phone's signal. */
  heardGame(at: number, peerRxq: number | null): void {
    if (at - this.lastGameAt > PEER_GAP_MS) this.gameSince = at;
    this.lastGameAt = at;
    this.heardRxq(at, peerRxq);
  }

  /** A frame of the friend's (a game frame, or its own lobby frame once this phone began), and its receive quality of this phone (null: none). */
  heardRxq(at: number, q: number | null): void {
    // (after a gap the runs start over: what the friend said before it says nothing of now)
    if (at - this.lastHeardAt > PEER_GAP_MS)
      this.lowSince = this.highSince = null;
    this.lastHeardAt = at;
    if (q === null) return;
    if (q <= ROBUST_RXQ) {
      this.lowSince ??= at;
      this.highSince = null;
    } else if (q >= FAST_RXQ) {
      this.highSince ??= at;
      this.lowSince = null;
    } else this.lowSince = this.highSince = null;
  }

  /** Each pump during a live match: `s` is the lockstep's status. */
  adapt(s: LockstepStatus): void {
    if (!this.enabled) return;
    const now = this.transport.now();
    // (nothing outstanding counts as progress: paused, or stalled with everything sealed acknowledged; and so does a
    // paused friend, whose acknowledgements say nothing of this phone's signal: a hidden page may get no frames and no
    // timers, its lockstep fed nothing, while its link repeats the paused frame it handed over on the way out)
    if (
      s.peerAck !== this.peerAckSeen ||
      s.peerAck >= s.newestSealed ||
      s.peerPaused
    ) {
      this.peerAckSeen = s.peerAck;
      this.peerAckAt = now;
    }
    if (this.tx === "fast" && now - this.fastSince >= FAST_SETTLED_MS)
      this.fastWait = FAST_AFTER_MS;
    if (
      now - this.switchedAt < SWITCH_HOLD_MS ||
      now - this.lastHeardAt > PEER_GAP_MS
    )
      return;
    if (this.tx === "fast") {
      if (this.lowSince !== null && now - this.lowSince >= ROBUST_AFTER_MS)
        this.switchTo("robust", "rxq");
      // (counted from when the friend's game frames last started arriving: right after an outage they still carry old
      // acks, for the latency and a packet; and a turn sealed after a spell with nothing outstanding is acknowledged a
      // round trip and up to two packets later, which at the longest round trips pairing allows is more than 1.5 s)
      else if (
        now - this.lastGameAt <= PEER_GAP_MS &&
        now - Math.max(this.peerAckAt, this.gameSince) >=
          Math.max(ACK_STALL_MS, this.rttMs() + ACK_RTT_SPARE_MS)
      ) {
        this.switchTo("robust", "acks");
        this.fastWait = Math.min(FAST_AFTER_MAX_MS, this.fastWait * 2);
      }
    } else if (this.highSince !== null && now - this.highSince >= this.fastWait)
      this.switchTo("fast", "rxq");
  }

  private switchTo(mode: ModemMode, why: ModeReason): void {
    if (mode === this.tx) return;
    const now = this.transport.now();
    this.transport.setMode(mode);
    this.tx = mode;
    this.switchedAt = now;
    // (the waits count from the switch: a friend that kept saying "good" while fast failed it mustn't bring it straight back)
    this.lowSince = this.highSince = null;
    if (mode === "fast") this.fastSince = now;
    this.last = { at: now, to: mode, why };
    if (why === "rxq" || why === "acks") this.switches++;
  }
}
