import type { OutFrame } from "../../link/transport";
import { BitWriter, seBits, ueBits } from "../codec";
import type { Limits } from "./limits";
import type { Outbox, Sealed } from "./outbox";
import type { Outcome } from "./outcome";
import type { HashTrail } from "./trail";
import {
  CHECKPOINT_BITS,
  CHECKPOINT_EVERY,
  END_CODES,
  END_REPORT_BITS,
  FIXED_BITS,
  type EndState,
} from "./wire";

/** What a frame says about this phone right now. */
export interface FrameInputs {
  tick: number;
  ackThrough: number;
  paused: boolean;
  rxq: number;
  /** The oldest segment's frame goes alone (the peer starves for it). */
  focused: boolean;
}

interface Packed {
  bits: Uint8Array;
  nbits: number;
}

/** tickLag as a frame ending at `to` writes it: clamped to its bounds (see the lockstep header). */
export const lagOf = (limits: Limits, to: number, tick: number): number =>
  Math.max(limits.lag.min, Math.min(limits.lag.max, to - tick));

/** ack as a frame ending at `to` writes it: clamped to its bounds. */
export const ackOf = (limits: Limits, to: number, ackThrough: number): number =>
  Math.max(limits.ack.min, Math.min(limits.ack.max, ackThrough - to));

/** Encodes the outbox's segments as game frames, one per segment. */
export class FrameWriter {
  constructor(
    private readonly limits: Limits,
    private readonly outbox: Outbox,
    private readonly outcome: Outcome,
    private readonly hashTrail: HashTrail,
  ) {}

  /** The frames for the air, one per segment, keys (start turns) ascending. */
  build(s: FrameInputs): OutFrame[] {
    const { segs, newestSealed, peerAck } = this.outbox;
    this.outbox.trim();
    // frames describe min(peerAck + 1, newestSealed) … newestSealed, each segment from its oldest unacknowledged turn
    const lo = Math.min(peerAck + 1, newestSealed);
    const out: OutFrame[] = [];
    for (let i = 0; i < segs.length; i++) {
      const key = segs[i]!;
      const newest = i === segs.length - 1;
      out.push({
        ...this.frame(
          s,
          Math.max(key, lo),
          newest ? newestSealed : segs[i + 1]! - 1,
          newest,
        ),
        key,
      });
    }
    return s.focused ? out.slice(0, 1) : out;
  }

  /**
   * Own turn u as frames describe it, if it has commands. Past this phone's
   * decision every turn is described as empty: no phone steps one, and the
   * end report then always fits.
   */
  private described(u: number): Sealed | undefined {
    const sealed = this.outbox.turn(u);
    const { decision } = this.outcome;
    return sealed?.cmds.length && !(decision && u > decision.tick)
      ? sealed
      : undefined;
  }

  private frameBits(
    s: FrameInputs,
    from: number,
    to: number,
    checkpoint: boolean,
    end: EndState,
  ): number {
    let n = 0;
    let body = 0;
    let last = from - 1;
    for (let u = from; u <= to; u++) {
      const sealed = this.described(u);
      if (!sealed) continue;
      n++;
      body +=
        ueBits(u - last - 1) + ueBits(sealed.cmds.length - 1) + sealed.nbits;
      last = u;
    }
    return (
      FIXED_BITS +
      ueBits(to - from) +
      seBits(lagOf(this.limits, to, s.tick)) +
      seBits(ackOf(this.limits, to, s.ackThrough)) +
      ueBits(n) +
      body +
      (checkpoint ? CHECKPOINT_BITS : 1) +
      (end === "decided" ? END_REPORT_BITS : 0)
    );
  }

  /** One segment's frame, from … to. Only the newest carries the end report. */
  private frame(
    s: FrameInputs,
    from: number,
    to: number,
    newest: boolean,
  ): Packed {
    const { capacity } = this.limits;
    const cp = this.hashTrail.latest();
    let end: EndState =
      this.outcome.state === "decided" && !newest
        ? "playing"
        : this.outcome.state;
    let checkpoint = cp !== null;
    if (end === "decided") {
      // room for the report: the checkpoint goes first, then the newest turns (they go out once acks arrive);
      // with no room even for the oldest unacknowledged turn, end = 0 for the moment: the turns come first (only
      // while the peer still lacks a turn up to the decision: once it holds them all, the frame describes only
      // empty turns and the report fits)
      let t = to;
      while (this.frameBits(s, from, t, checkpoint, end) > capacity) {
        if (checkpoint) checkpoint = false;
        else if (t > from) t--;
        else break;
      }
      if (this.frameBits(s, from, t, checkpoint, end) <= capacity)
        return this.write(s, from, t, checkpoint, end);
      end = "playing";
      checkpoint = cp !== null;
    }
    // (the window rule cut the segment so that its frame fits with the checkpoint, at the header's bounds)
    if (checkpoint && this.frameBits(s, from, to, true, end) > capacity)
      checkpoint = false;
    if (this.frameBits(s, from, to, checkpoint, end) > capacity)
      throw new Error(
        `lockstep: the frame for turns ${from}–${to} doesn't fit`,
      );
    return this.write(s, from, to, checkpoint, end);
  }

  private write(
    s: FrameInputs,
    from: number,
    to: number,
    checkpoint: boolean,
    end: EndState,
  ): Packed {
    const wr = new BitWriter();
    wr.bits(0b01, 2);
    wr.bit(s.paused ? 1 : 0);
    wr.bits(END_CODES.indexOf(end), 2);
    wr.bits(s.rxq, 3);
    wr.bits(to & 0xffff, 16);
    wr.ue(to - from);
    wr.se(lagOf(this.limits, to, s.tick));
    wr.se(ackOf(this.limits, to, s.ackThrough));
    const turns: [number, Sealed][] = [];
    for (let u = from; u <= to; u++) {
      const sealed = this.described(u);
      if (sealed) turns.push([u, sealed]);
    }
    wr.ue(turns.length);
    let last = from - 1;
    for (const [u, sealed] of turns) {
      wr.ue(u - last - 1);
      wr.ue(sealed.cmds.length - 1);
      wr.append(sealed.bits, sealed.nbits);
      last = u;
    }
    const cp = this.hashTrail.latest();
    if (checkpoint && cp) {
      wr.bit(1);
      wr.bits((cp.tick / CHECKPOINT_EVERY) & 15, 4);
      wr.bits(cp.trail & 0xffff, 16);
    } else wr.bit(0);
    if (end === "decided") {
      wr.bits(this.outcome.decision!.tick & 0xffff, 16);
      wr.bits(this.outcome.decision!.trail & 0xffff, 16);
    }
    return { bits: wr.bytes(), nbits: wr.nbits };
  }
}
