// Sitting idle at 1x with nothing urgent and no input: the first time (after T.pokes.idleSparkle.afterS) the world gets a
// turn (an out-event { type: 'ui/idle', n } for registerEvent: track D sparkles a poke target); from the second idle
// (after T.clock.idleNudge) the 4x button pulses.
import { T } from "../../sim/tuning.js";
import { isBlocked } from "../../sim/game.js";
import type { State } from "../../sim/types.js";
import type { UiEvent } from "../types.js";
import type { App, Parts } from "./state.js";

export function createIdle(app: App, ui: Parts, handle: (ev: UiEvent) => void) {
  let idleN = 0,
    calmSince = 0,
    nudged = false;
  let idleSince: number | null = null; // the last input before the current idle stretch
  return function idleNudge(s: State, now: number) {
    // (not while a Next-up goal waits: "Nothing urgent" next to "Squish the bugs" reads as a contradiction)
    const calm =
      s.clock.phase === "grow" &&
      s.clock.speed === 1 &&
      !s.story.dialog.length &&
      !s.story.goal &&
      !isBlocked(s) &&
      !ui.sheets.id;
    if (!calm) calmSince = now;
    if (idleSince != null && (!calm || app.lastInput !== idleSince))
      idleSince = null; // a tap or a lesson ends it
    const wait =
      (idleN === 0 ? T.pokes.idleSparkle.afterS : T.clock.idleNudge) * 1000;
    if (
      idleSince == null &&
      calm &&
      now - Math.max(app.lastInput, app.lastAlert, calmSince) > wait
    ) {
      idleSince = app.lastInput;
      idleN++;
      handle({ type: "ui/idle", n: idleN });
    }
    const nudge = idleSince != null && idleN >= 2;
    ui.dock.setNudge(nudge);
    if (nudge && !nudged) {
      nudged = true;
      ui.toasts.toast("Nothing urgent. Fast-forward?", "", "ff");
    }
  };
}
