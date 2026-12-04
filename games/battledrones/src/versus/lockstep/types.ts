import type { Faction } from "../../sim/types";
import type { EndState } from "./wire";

/** The end check, once this phone's world is decided: "pending" until the peer's end report arrives (or before the end). */
export type EndCheck = "pending" | "ok" | "mismatch" | "unverified";

/** How a desync was found: a checkpoint, the end check, the peer's word (end = 2), or leave("desync"). */
export type DesyncReason = "checkpoint" | "end" | "peer" | "local";

export interface Decision {
  winner: Faction | "draw";
  resigned?: Faction | null;
}

export interface LockstepOptions {
  /** The side this phone commands. */
  local: Faction;
  /** Input delay D in ticks, 3–8, fixed for the match. */
  delay: number;
  mapWidth: number;
  mapHeight: number;
  /** Payload bits per packet (LinkTransport.capacity()). */
  capacity: number;
  /** parseInt(worldHash(setup world), 16): folded into the trail before tick 0. */
  setupHash: number;
  /** Monotonic milliseconds (the link's clock). */
  now: () => number;
  /** K, the segments (frames in the rotation) the window rule allows at most; default segmentsFor(delay). 1: one frame, plain latest state. */
  segmentsMax?: number;
}

export interface LockstepStatus {
  /** The tick this phone steps next. */
  tick: number;
  delay: number;
  /** The last commandsFor() stalled waiting for a peer turn. */
  stalled: boolean;
  /** Time spent stalled so far. */
  stallMs: number;
  /** ackThrough − tick: the peer turns held beyond the one about to be stepped. */
  slack: number;
  /** The peer's slack from its newest frame (ack + tickLag); null before one arrives. */
  peerSlack: number | null;
  paused: boolean;
  peerPaused: boolean;
  /** The newest packet from the peer was a lobby frame: it is still loading. */
  peerInLobby: boolean;
  end: EndState;
  peerEnd: EndState;
  /** Commands drained but not sealed yet (they wait for acks to shrink the window). */
  queued: number;
  /** Ticks the oldest of them (or the order it replaced) has waited: the HUD shows "Orders queued" past 20 (2 s). */
  queuedTicks: number;
  newestSealed: number;
  /** The peer turns this phone holds, contiguous. */
  ackThrough: number;
  /** This phone's turns the peer holds. */
  peerAck: number;
  /** When a new peer turn last arrived (the stall overlays count from it), on the injected clock. */
  lastNewTurnAt: number;
  /** When the peer's frames last stopped saying paused (−Infinity: never): it owed no turn before (the session's waiting.ms). */
  peerResumedAt: number;
  desync: boolean;
  desyncReason: DesyncReason | null;
  endCheck: EndCheck;
  /** This phone's decided world: the tick it was decided on, and how. */
  decided: (Decision & { tick: number }) | null;
  /** The peer's receive quality of this phone (0–7), from its newest frame. */
  peerRxq: number | null;
  framesIn: number;
  /** Game frames rejected (codec errors, bounds). */
  framesBad: number;
  /** Mean ticks from an order being drained (or the queued one it replaced) to the turn it was sealed in; null before any. */
  orderDelay: number | null;
  /**
   * What a player feels of it: real time (the link's clock) from each command
   * being drained (the tick after its tap; for one that replaced queued
   * orders, the oldest of theirs, as orderDelay counts) to this phone stepping
   * the turn it was sealed in, so the queue's wait and every stall on the way
   * count. This phone's own pause doesn't (a player doesn't feel the pause
   * menu as a slow order), as stallMs leaves it out; a friend's pause stalls
   * this phone, and counts in both. Each piece of a split order counts once.
   * Mean and worst (ms); null before any. (A tap made during a stall waits in
   * the Controller until the stall ends, unseen here.)
   */
  orderWait: { meanMs: number; worstMs: number } | null;
  /** Frames in the rotation: the segments with unacknowledged turns (1 when there are none). */
  segments: number;
}
