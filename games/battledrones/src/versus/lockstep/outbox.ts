import type { Command } from "../../sim/types";
import {
  BitReader,
  BitWriter,
  canonicalize,
  commandBits,
  decodeCommands,
  encodeCommand,
  ueBits,
} from "../codec";
import type { Limits } from "./limits";
import { OrderQueue } from "./order-queue";
import type { OrderStats } from "./order-stats";
import {
  CHECKPOINT_BITS,
  FIXED_BITS,
  SPAN_MAX,
  TURN_COMMANDS_MAX,
} from "./wire";

export interface Sealed {
  /** The decoded form: what both phones step. */
  cmds: Command[];
  /** Its encoding, copied into every frame that describes the turn. */
  bits: Uint8Array;
  nbits: number;
  /** When each of its commands was drained (the link's clock), as the order wait counts from: see LockstepStatus.orderWait. */
  drainedAt?: number[];
}

/**
 * This phone's own turns: the queue of drained orders, the turns sealed from
 * it, and the segments (one frame each) that carry the ones the peer hasn't
 * acknowledged.
 */
export class Outbox {
  readonly queue = new OrderQueue();
  /** Own sealed turns (turns 0 … D−1 are empty and never stored). */
  private readonly mine = new Map<number, Sealed>();
  /** Everything below this has been pruned from `mine`. */
  private pruned = 0;
  /**
   * The segments' start turns, ascending: each is one frame, keyed by it. A
   * segment runs to the next one's start − 1, the newest to newestSealed.
   * Cut when turns are sealed; acks only drop whole segments from the front
   * (trim), and frames start at peerAck + 1 within the oldest.
   */
  readonly segs: number[];
  newestSealed: number;
  /** The newest of this phone's turns the peer says it holds. */
  peerAck: number;

  constructor(
    private readonly limits: Limits,
    private readonly stats: OrderStats,
  ) {
    // both phones hold turns 0 … D−1 (empty) from the start
    this.newestSealed = this.peerAck = limits.delay - 1;
    this.segs = [limits.delay - 1];
  }

  turn(tick: number): Sealed | undefined {
    return this.mine.get(tick);
  }

  /** The peer says it holds our turns through `through`; it can't hold one that isn't sealed. True if that moved peerAck. */
  acknowledge(through: number): boolean {
    const holds = Math.min(through, this.newestSealed);
    if (holds <= this.peerAck) return false;
    this.peerAck = holds;
    return true;
  }

  /**
   * Seal turn T: canonicalize what was drained onto the queue, then move
   * commands from its front while the window rule allows, and place T in the
   * newest segment or a new one. `tick` is the tick being stepped;
   * `affordable(k)` is how many segments the peer's slack can pay for, up to k.
   */
  seal(
    T: number,
    drained: readonly Command[],
    tick: number,
    affordable: (k: number) => number,
  ): void {
    const { map, local, capacity, turnMax, segmentsMax } = this.limits;
    if (drained.length) this.stats.drained(tick);
    for (const c of drained)
      this.queue.add(
        canonicalize(c, { local, width: map.width, height: map.height }),
        tick,
      );
    this.trim();
    // the newest segment's frame as it stands: from its oldest unacknowledged turn (T when it has none) to T − 1
    const from = Math.max(this.segs[this.segs.length - 1]!, this.peerAck + 1);
    /** Segments with unacknowledged turns before T: after trim, all but perhaps the newest. */
    const open = this.segs.length - (from >= T ? 1 : 0);
    let nonEmpty = 0;
    let body = 0;
    let last = from - 1;
    for (let u = from; u < T; u++) {
      const s = this.mine.get(u);
      if (!s?.cmds.length) continue;
      nonEmpty++;
      body += ueBits(u - last - 1) + ueBits(s.cmds.length - 1) + s.nbits;
      last = u;
    }
    /**
     * Where T goes holding `count` commands of `bits` bits: into the newest
     * segment's frame, a frame of its own, or neither. The span field is
     * counted at its widest too (limits.span), so the empty turns that join the
     * newest segment later always fit it.
     */
    const place = (count: number, bits: number): "joins" | "starts" | null => {
      const turn = count ? 1 : 0;
      const span = Math.max(T - from, this.limits.span);
      if (
        T - from <= SPAN_MAX &&
        this.boundBits(
          span,
          nonEmpty + turn,
          body + (turn && ueBits(T - last - 1) + ueBits(count - 1) + bits),
        ) <= capacity
      )
        return "joins";
      return this.boundBits(
        this.limits.span,
        turn,
        turn && 1 + ueBits(count - 1) + bits,
      ) <= capacity
        ? "starts"
        : null;
    };
    // (a new segment adds a packet to the rotation: the slack gate says how many the peer can afford)
    const afford = open ? affordable(segmentsMax) : 1;
    const wr = new BitWriter();
    let prev: readonly number[] | null = null;
    let count = 0;
    const drainedAt: number[] = [];
    while (this.queue.length && count < TURN_COMMANDS_MAX) {
      const q = this.queue.front()!;
      const turnBits = wr.nbits + commandBits(q.command, map, prev);
      if (turnBits > turnMax) break;
      // the window: peerAck + 1 … T in at most K segments, T in the newest one or in one more
      const where = place(count + 1, turnBits);
      if (
        !where ||
        (where === "joins"
          ? Math.max(open, 1) > segmentsMax
          : open + 1 > afford)
      )
        break;
      prev = encodeCommand(wr, q.command, map, prev);
      drainedAt.push(this.stats.sealed(T, q.at));
      this.queue.shift();
      count++;
    }
    this.stats.forgetBefore(this.queue.oldestAt(Infinity));
    const bits = wr.bytes();
    // the decoded form, as the peer will read it: both phones step exactly this
    const cmds = count
      ? decodeCommands(new BitReader(bits, wr.nbits), count, map, local)
      : [];
    this.mine.set(T, {
      cmds,
      bits,
      nbits: wr.nbits,
      ...(count ? { drainedAt } : {}),
    });
    // (an empty T always joins, unless a garbage frame stretched the window past its bound: then it starts a segment
    // even past K, since a turn can't be refused)
    if (place(count, wr.nbits) !== "joins") this.segs.push(T);
    this.newestSealed = T;
  }

  /**
   * The most bits a segment's frame describing `span + 1` turns, `nonEmpty` of
   * them with commands taking `body` bits (gaps and counts included), can ever
   * take: tickLag and ack at their widest, with the checkpoint reserve. The
   * window rule cuts segments by it, so their frames always fit.
   */
  private boundBits(span: number, nonEmpty: number, body: number): number {
    return (
      FIXED_BITS +
      ueBits(span) +
      this.limits.lag.bits +
      this.limits.ack.bits +
      ueBits(nonEmpty) +
      body +
      CHECKPOINT_BITS
    );
  }

  /** Segments with turns the peer doesn't hold (at least 1: the frames always describe newestSealed). */
  openSegments(): number {
    let n = 0;
    for (let i = 0; i < this.segs.length; i++)
      if (
        (i + 1 < this.segs.length ? this.segs[i + 1]! - 1 : this.newestSealed) >
        this.peerAck
      )
        n++;
    return Math.max(1, n);
  }

  /** Drop the segments the peer holds entirely. The newest stays: frames always describe at least newestSealed. */
  trim(): void {
    while (this.segs.length > 1 && this.segs[1]! - 1 <= this.peerAck)
      this.segs.shift();
  }

  /** Forget the turns no frame or step needs any more. */
  prune(tick: number): void {
    // frames start at min(peerAck + 1, newestSealed), and the next step needs `tick`
    const keep = Math.min(this.peerAck + 1, tick);
    while (this.pruned < keep) this.mine.delete(this.pruned++);
  }
}
