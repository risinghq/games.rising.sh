import {
  CHECKPOINTS_KEPT,
  CHECKPOINT_EVERY,
  TRAIL_START,
  foldTrail,
} from "./wire";

/**
 * The hash trail of the world and its checkpoints: every CHECKPOINT_EVERY
 * ticks this phone's trail is compared with the peer's low 16 bits. A method
 * that compares returns true when the two disagree.
 */
export class HashTrail {
  private value: number;
  /** This phone's newest checkpoints: (tick, trail). */
  private readonly kept: { tick: number; trail: number }[] = [];
  /** Peer checkpoints for ticks not stepped here yet: tick → trail's low 16 bits. */
  private readonly pending = new Map<number, number>();
  /** Every checkpoint both ways, for "Copy debug info". */
  private readonly own: [number, number][] = [];
  private readonly heard: [number, number][] = [];

  constructor(setupHash: number) {
    this.value = foldTrail(TRAIL_START, setupHash >>> 0);
  }

  /** The trail after the last tick stepped. */
  current(): number {
    return this.value;
  }

  /** This phone's newest checkpoint, the one frames carry. */
  latest(): { tick: number; trail: number } | null {
    return this.kept[this.kept.length - 1] ?? null;
  }

  /** Fold the world hash after stepping `tick`. `checkpoint`: this tick took one; `mismatch`: the peer's report for it disagrees. */
  step(
    tick: number,
    worldHash32: number,
  ): { checkpoint: boolean; mismatch: boolean } {
    this.value = foldTrail(this.value, worldHash32 >>> 0);
    if (tick % CHECKPOINT_EVERY !== 0)
      return { checkpoint: false, mismatch: false };
    this.kept.push({ tick, trail: this.value });
    if (this.kept.length > CHECKPOINTS_KEPT) this.kept.shift();
    this.own.push([tick, this.value]);
    const theirs = this.pending.get(tick);
    for (const t of [...this.pending.keys()])
      if (t <= tick) this.pending.delete(t);
    return {
      checkpoint: true,
      mismatch: theirs !== undefined && !this.agrees(this.value, theirs),
    };
  }

  /** The peer's checkpoint `idx` (tick / 50 mod 16) with its trail's low 16 bits, heard while this phone is at `tick`. */
  hear(idx: number, trail16: number, tick: number): boolean {
    // the checkpoint nearest this phone's own tick / 50 with that index
    const base = tick / CHECKPOINT_EVERY;
    const at = (idx + 16 * Math.round((base - idx) / 16)) * CHECKPOINT_EVERY;
    if (at < 0) return false;
    const last = this.heard[this.heard.length - 1];
    if (!last || last[0] !== at) this.heard.push([at, trail16]);
    if (at >= tick) {
      this.pending.set(at, trail16);
      return false;
    }
    const mine = this.kept.find((c) => c.tick === at);
    return mine !== undefined && !this.agrees(mine.trail, trail16);
  }

  /** Both trails' checkpoints (the peer's are its trails' low 16 bits). */
  history(): { own: [number, number][]; peer: [number, number][] } {
    return { own: this.own.slice(), peer: this.heard.slice() };
  }

  private agrees(trail: number, trail16: number): boolean {
    return (trail & 0xffff) === trail16;
  }
}
