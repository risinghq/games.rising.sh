import type { Command } from "../../sim/types";
import type { GameFrame } from "./wire";

/** The peer's turns: the ones not yet stepped, and how far this phone holds them in a row. */
export class Inbox {
  /** The newest peer turn this phone holds with every turn before it. */
  ackThrough: number;
  /** When ackThrough last moved, on the link's clock: what a stall waits for. */
  lastNewTurnAt: number;
  /** The peer's non-empty turns not yet stepped (past ackThrough too, from frames that came out of order). */
  private readonly theirs = new Map<number, Command[]>();
  /** Peer turns past ackThrough this phone holds already, empty or not: ackThrough runs through them once the gap fills. */
  private readonly ahead = new Set<number>();

  constructor(delay: number, now: number) {
    // both phones hold turns 0 … D−1 (empty) from the start
    this.ackThrough = delay - 1;
    this.lastNewTurnAt = now;
  }

  turn(tick: number): Command[] {
    return this.theirs.get(tick) ?? [];
  }

  release(tick: number): void {
    this.theirs.delete(tick);
  }

  /**
   * Keep the turns a frame describes that this phone doesn't hold yet, empty
   * or not (each is taken once), and run ackThrough through every turn now held
   * in a row. Segments arrive in rotation, and after a lost packet a later one
   * first: its turns wait in `ahead` until the gap fills. True if ackThrough moved.
   */
  take(f: GameFrame, at: number): boolean {
    let i = 0;
    for (let u = Math.max(f.from, this.ackThrough + 1); u <= f.to; u++) {
      while (i < f.turns.length && f.turns[i]![0] < u) i++;
      if (this.ahead.has(u)) continue;
      this.ahead.add(u);
      const t = f.turns[i];
      if (t && t[0] === u) this.theirs.set(u, t[1]);
    }
    const before = this.ackThrough;
    while (this.ahead.delete(this.ackThrough + 1)) this.ackThrough++;
    if (this.ackThrough === before) return false;
    this.lastNewTurnAt = at;
    return true;
  }
}
