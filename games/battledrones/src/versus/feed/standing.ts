import type { Faction } from "../../sim/types";
import {
  addOutcome,
  moveOutcome,
  readTally,
  withOutcome,
  type DuelOutcome,
  type DuelTally,
} from "../records";
import type { FeedEnv } from "./env";

export const outcomeOf = (
  winner: Faction | "draw",
  local: Faction,
): DuelOutcome =>
  winner === "draw" ? "draw" : winner === local ? "win" : "loss";

/**
 * The win/loss record's entry for this match. It is written as soon as the
 * result is known (decided here, or aborted), once, but for two moves: a
 * stand-in outcome gives way to the match's own end, and a decided result the
 * worlds then contradict (the end check, the friend's end report) becomes no
 * contest. Never on a practice link (it keeps no record).
 */
export class Standing {
  private settled: DuelOutcome | null = null;
  /** `settled` is abandoned for now: counted when the page went hidden mid-match. */
  private standIn = false;
  private tally: DuelTally | null = null;

  constructor(
    private readonly practice: boolean,
    private readonly store: FeedEnv["local"],
  ) {}

  /** The outcome counted (null: not yet; the stand-in a hidden page counted isn't one). */
  get outcome(): DuelOutcome | null {
    return this.standIn ? null : this.settled;
  }

  /**
   * Count the match once, but for the two moves: the stand-in gives way to the
   * match's own end, and a result counted at the decision that the worlds then
   * turn out to contradict is no contest, as the end screen then says. Each
   * moves over in the record.
   */
  settle(o: DuelOutcome): void {
    if (this.settled === null) {
      this.settled = o;
      if (!this.practice) this.tally = addOutcome(o, this.store);
      return;
    }
    if (this.standIn) {
      this.standIn = false;
      if (o !== this.settled && !this.practice)
        this.tally = moveOutcome(this.settled, o, this.store);
      this.settled = o;
      return;
    }
    const decided =
      this.settled === "win" ||
      this.settled === "loss" ||
      this.settled === "draw";
    if (o !== "noContest" || !decided) return;
    if (!this.practice) this.tally = moveOutcome(this.settled, o, this.store);
    this.settled = o;
  }

  /**
   * The page went hidden (the player switched away, or is closing the
   * browser: a phone fires no pagehide when it closes or kills it from the
   * background). A match not counted yet counts now: as the lockstep has it
   * (`now`), else abandoned until the match's own end, should the page come
   * back, moves it over.
   */
  wentHidden(now: DuelOutcome | null): void {
    if (this.practice || this.settled !== null) return;
    this.settle(now ?? "abandoned");
    this.standIn = now === null;
  }

  /** The record as it stands, or as it will be once `now` (the lockstep's outcome, if any) is counted. */
  tallyNow(now: DuelOutcome | null): DuelTally {
    return (
      this.tally ??
      (now ? withOutcome(readTally(this.store), now) : readTally(this.store))
    );
  }
}
