import type { Command, World } from "../../sim/types";
import { liftGroupsFirst, type LiftInFlight } from "./lift-groups";

/** A lift sent this many ticks ago and still not stepped never will be (the codec dropped it): lift groups first forgets it. */
const LIFT_FLIGHT_MAX = 600;

/**
 * The orders this phone drained that haven't been stepped yet. A lift lands D
 * ticks (or a queue's wait) after its tap, so a select-all right after it
 * would find no lift in the world yet, then split, and its Goliath piece
 * would land on a lift hooking on by then: the lifts in flight go to
 * liftGroupsFirst.
 *
 * Every order drained is also in flight for the Controller (Controller.inFlight)
 * until its turn is stepped. One the lockstep replaced in its queue before it
 * went out never lands: once a drain leaves the queue empty and that tick + D
 * is stepped, whatever was drained by then comes off (Controller.settled).
 */
export class OrdersInFlight {
  private readonly lifts: (LiftInFlight & { at: number })[] = [];
  /**
   * Ticks whose drain left the lockstep nothing waiting for room in a turn,
   * oldest first: all drained by then is sealed for that tick + D at the
   * latest, or was replaced in the queue and never goes out.
   */
  private readonly drainedAll: number[] = [];

  constructor(private readonly delay: number) {}

  /** What to seal for `tick` from what the Controller drained. */
  seal(w: World, drained: readonly Command[], tick: number): Command[] {
    const out = liftGroupsFirst(w, drained, this.lifts);
    for (const c of drained)
      if (c.type === "lift")
        this.lifts.push({
          goliathId: c.goliathId,
          condors: c.unitIds.slice(),
          at: tick,
        });
    return out;
  }

  /** The drain on `tick` left the lockstep's queue empty. */
  drainedAllOn(tick: number): void {
    this.drainedAll.push(tick);
  }

  /**
   * Tick `t` was stepped with `mine` as this phone's commands. Returns the
   * newest tick whose drained orders have all had their turn by now (null:
   * none), for Controller.settled.
   */
  stepped(t: number, mine: readonly Command[]): number | null {
    let through: number | null = null;
    while (this.drainedAll.length > 0 && this.drainedAll[0]! + this.delay <= t)
      through = this.drainedAll.shift()!;
    // (the lifts that landed are in the world now; one the codec dropped, naming too many Condors, never lands)
    for (const c of mine)
      if (c.type === "lift") {
        const i = this.lifts.findIndex((l) => l.goliathId === c.goliathId);
        if (i >= 0) this.lifts.splice(i, 1);
      }
    while (this.lifts.length > 0 && t - this.lifts[0]!.at > LIFT_FLIGHT_MAX)
      this.lifts.shift();
    return through;
  }
}
