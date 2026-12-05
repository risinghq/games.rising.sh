import { PEER_HEARD_MS, type Session } from "../session";
import type { OverlayState, StallKind } from "../hud";

/** A stall shows after this long with no new turn from the friend (SOUND-DUEL.md "Stall overlays"). */
const WAIT_SHOW_MS = 500;
/** … "Signal lost: bring the phones closer" after this long … */
const SIGNAL_LOST_MS = 5000;
/** … and Leave after this long of it, or LEAVE_ANY_MS of any stall (packets arriving: the friend paused or loading). */
const LEAVE_LOST_MS = 30_000;
const LEAVE_ANY_MS = 60_000;

type SessionStatus = ReturnType<Session["status"]>;

/**
 * The stall overlays, and the exits a stall opens. The latest stall seen is
 * kept while paused (the pause menu's Leave reads it) and cleared once the
 * match moves.
 */
export class Stalls {
  private last: { kind: StallKind; ms: number } | null = null;

  /** The stall to show now (null: none), given the session's status. */
  observe(
    st: SessionStatus,
    over: boolean,
    userPaused: boolean,
  ): OverlayState["stall"] {
    const ls = st.lockstep;
    const wt = st.waiting;
    if (wt && !over) {
      // (the friend's frames arrive but it has no turn of its own yet: it hasn't stepped tick 0, its art is loading)
      const loading =
        wt.why === "load" ||
        (!!ls && ls.ackThrough < ls.delay && st.link.sinceRx <= PEER_HEARD_MS);
      const kind: StallKind =
        wt.why === "paused"
          ? "paused"
          : loading
            ? "load"
            : wt.ms >= SIGNAL_LOST_MS
              ? "lost"
              : "wait";
      this.last = { kind, ms: wt.ms };
      if (wt.ms >= WAIT_SHOW_MS)
        return {
          kind,
          leave:
            (kind === "lost" && wt.ms >= LEAVE_LOST_MS) ||
            wt.ms >= LEAVE_ANY_MS,
        };
    } else if (!userPaused && !ls?.paused) this.last = null;
    return null;
  }

  /**
   * The pause menu's ways out besides Resign. "Resign and leave" while packets
   * arrive (heard within PEER_HEARD_MS); "Leave (no result)" once "Signal lost"
   * showed, a stall reached LEAVE_ANY_MS, or nothing has been heard for
   * SIGNAL_LOST_MS.
   */
  exits(link: SessionStatus["link"]): {
    resignAndLeave: boolean;
    leave: boolean;
  } {
    const s = this.last;
    return {
      resignAndLeave: link.sinceRx <= PEER_HEARD_MS,
      leave:
        (s !== null && (s.kind === "lost" || s.ms >= LEAVE_ANY_MS)) ||
        link.sinceRx > SIGNAL_LOST_MS,
    };
  }
}
