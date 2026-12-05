import type { Command, Faction } from "../../sim/types";
import {
  BitReader,
  C_MAX,
  CodecError,
  decodeCommands,
  seBits,
  ueBits,
  type MapSize,
} from "../codec";

/** Ticks between checkpoints (5 s). */
export const CHECKPOINT_EVERY = 50;
/** Own checkpoints kept to compare with the peer's. */
export const CHECKPOINTS_KEPT = 8;
/** The most header bits a frame describing one turn can take (tickLag and ack within their bounds, D ≤ 8). */
export const HEADER_MAX = 57;
/** Commands in one turn at most (its count is UE(count − 1) ≤ 7 bits). */
export const TURN_COMMANDS_MAX = 15;
/** A frame describes at most this many turns past `from`. */
export const SPAN_MAX = 64;
/** A frame whose `to` is further than this from ackThrough is garbage. */
const TO_JUMP_MAX = 200;
/** The receiver takes turns from a frame whose `from` is at most this far past its ackThrough (segments arrive out of order). */
export const AHEAD_MAX = 128;
/** No reply to the end check for this long: "Not verified". */
export const END_CHECK_MS = 10_000;
/** The trail starts here (FNV-1a's offset basis), and folds each tick's world hash in. */
export const TRAIL_START = 0x811c9dc5;

export const FIXED_BITS = 2 + 1 + 2 + 3 + 16;
/** The hash flag, plus hashIdx and the trail's low 16 bits when a checkpoint rides along. */
export const CHECKPOINT_BITS = 1 + 4 + 16;
export const END_REPORT_BITS = 16 + 16;

/**
 * The header fields a segment's frame is cut for at input delay D, at their
 * bounds (SOUND-DUEL.md "Bounds"): tickLag in [−D−1, D], ack in [−2D−1,
 * 3D+1], and the span, which reaches 2D + 1 with an honest peer (the frame
 * that brought ackThrough to A was sent at the peer's tick A − D or later, and
 * said it held this phone's turns through A − D − 1 at least; and
 * newestSealed ≤ tick + D ≤ ackThrough + 1 + D).
 */
export function headerBounds(D: number) {
  const bound = (min: number, max: number) => ({
    min,
    max,
    bits: Math.max(seBits(min), seBits(max)),
  });
  return {
    lag: bound(-D - 1, D),
    ack: bound(-2 * D - 1, 3 * D + 1),
    span: 2 * D + 1,
  };
}

/**
 * The smallest capacity the window rule always makes progress in at input
 * delay D: the largest single command (C_MAX) alone in the window. Even then
 * the window holds the empty turns latency leaves unacknowledged, so the
 * command joins the newest segment with its gap and the span at their bound,
 * the header at its bounds and the checkpoint reserve: 175 bits at D = 3 to
 * 183 at D = 8. (A window this phone's turns never leave can't start a
 * segment of its own: that waits for every turn before it to be acknowledged.)
 * Real links carry 186 or 188.
 */
export const minCapacity = (delay: number): number => {
  const b = headerBounds(delay);
  return (
    FIXED_BITS +
    ueBits(b.span) +
    b.lag.bits +
    b.ack.bits +
    ueBits(1) +
    ueBits(b.span) +
    ueBits(0) +
    C_MAX +
    CHECKPOINT_BITS
  );
};

export const foldTrail = (trail: number, worldHash32: number): number =>
  Math.imul(trail ^ worldHash32, 0x01000193) >>> 0;

/** Receive quality in 3 bits, for game and lobby frames: clamp(floor(effective SNR dB / 3), 0, 7). */
export const rxqOf = (snrDb: number | null): number =>
  snrDb === null || Number.isNaN(snrDb)
    ? 0
    : Math.max(0, Math.min(7, Math.floor(snrDb / 3)));

export type EndState = "playing" | "left" | "desync" | "decided";
export const END_CODES: readonly EndState[] = [
  "playing",
  "left",
  "desync",
  "decided",
];

/** One game frame as read off the air (ticks unwrapped against what the receiver expects). */
export interface GameFrame {
  paused: boolean;
  end: EndState;
  rxq: number;
  from: number;
  to: number;
  tickLag: number;
  ack: number;
  /** Non-empty turns only, ascending, stamped with the sender's side. */
  turns: [number, Command[]][];
  checkpoint: { idx: number; trail16: number } | null;
  endReport: { tick16: number; trail16: number } | null;
}

/** The value ≡ v (mod 65536) nearest `expect`. */
export const unwrap16 = (v: number, expect: number): number => {
  let d = (v - expect) & 0xffff;
  if (d >= 0x8000) d -= 0x10000;
  return expect + d;
};

/**
 * Read a game frame (type 01). `expectTo` is the `to` the receiver expects
 * (its ackThrough). Throws CodecError on anything malformed: the whole frame
 * is rejected.
 */
export function readGameFrame(
  bits: Uint8Array,
  nbits: number,
  map: MapSize,
  sender: Faction,
  expectTo: number,
): GameFrame {
  const rd = new BitReader(bits, nbits);
  if (rd.bits(2) !== 1) throw new CodecError("not a game frame");
  const paused = rd.bit() === 1;
  const end = END_CODES[rd.bits(2)]!;
  const rxq = rd.bits(3);
  const to = unwrap16(rd.bits(16), expectTo);
  if (Math.abs(to - expectTo) > TO_JUMP_MAX)
    throw new CodecError(`to ${to} is too far from ${expectTo}`);
  const span = rd.ue();
  if (span > SPAN_MAX) throw new CodecError(`span ${span}`);
  const from = to - span;
  if (from < 0) throw new CodecError(`from ${from}`);
  const tickLag = rd.se();
  const ack = rd.se();
  const nonEmpty = rd.ue();
  if (nonEmpty > span + 1)
    throw new CodecError(`${nonEmpty} non-empty turns in ${span + 1}`);
  const turns: [number, Command[]][] = [];
  let next = from;
  for (let i = 0; i < nonEmpty; i++) {
    const turn = next + rd.ue();
    if (turn > to) throw new CodecError(`turn ${turn} is past to ${to}`);
    const count = rd.ue() + 1;
    if (count > TURN_COMMANDS_MAX)
      throw new CodecError(`${count} commands in a turn`);
    turns.push([turn, decodeCommands(rd, count, map, sender)]);
    next = turn + 1;
  }
  const checkpoint = rd.bit()
    ? { idx: rd.bits(4), trail16: rd.bits(16) }
    : null;
  const endReport =
    end === "decided" ? { tick16: rd.bits(16), trail16: rd.bits(16) } : null;
  return {
    paused,
    end,
    rxq,
    from,
    to,
    tickLag,
    ack,
    turns,
    checkpoint,
    endReport,
  };
}
