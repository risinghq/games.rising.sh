import type { Faction } from "../../sim/types";
import type { MapSize } from "../codec";
import { segmentsFor } from "./pacing";
import type { LockstepOptions } from "./types";
import { HEADER_MAX, headerBounds, minCapacity } from "./wire";

export const otherSide = (f: Faction): Faction => (f === "blue" ? "red" : "blue");

/** What one match's frames are cut to: fixed when the lockstep is made. */
export interface Limits {
  readonly local: Faction;
  readonly delay: number;
  readonly capacity: number;
  /** Bits of commands one turn can hold: TURN_MAX = capacity − 57, so a one-turn frame always fits. */
  readonly turnMax: number;
  /** K: segments with unacknowledged turns at most (frames in the rotation). */
  readonly segmentsMax: number;
  readonly map: MapSize;
  /** tickLag's and ack's bounds (SOUND-DUEL.md "Bounds"): frames write them clamped, and the window rule counts their widest codes. */
  readonly lag: { min: number; max: number; bits: number };
  readonly ack: { min: number; max: number; bits: number };
  /** The widest span a segment's frame reaches with an honest peer: 2D + 1 (headerBounds). */
  readonly span: number;
}

export function limitsOf(o: LockstepOptions): Limits {
  if (!Number.isInteger(o.delay) || o.delay < 3 || o.delay > 8) throw new RangeError(`input delay ${o.delay}: 3–8 ticks`);
  if (o.capacity < minCapacity(o.delay)) throw new RangeError(`capacity ${o.capacity}: at least ${minCapacity(o.delay)} bits at input delay ${o.delay}`);
  const segmentsMax = o.segmentsMax ?? segmentsFor(o.delay);
  if (!Number.isInteger(segmentsMax) || segmentsMax < 1) throw new RangeError(`segmentsMax ${segmentsMax}: a whole number, at least 1`);
  const { lag, ack, span } = headerBounds(o.delay);
  return {
    local: o.local,
    delay: o.delay,
    capacity: o.capacity,
    turnMax: o.capacity - HEADER_MAX,
    segmentsMax,
    map: { width: o.mapWidth, height: o.mapHeight },
    lag,
    ack,
    span
  };
}
