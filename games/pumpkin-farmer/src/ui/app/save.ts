// Saves: one slot, every write best effort. A save that can't be written (private mode, storage full or blocked) never
// loses the farm in this tab, but the player must know before they close it: one warning, again only after a save has
// worked in between. Also pauses the clock while the tab is hidden.
import { serialize, SAVE_KEY } from "../../sim/save.js";
import { speedRules } from "../../sim/game.js";
import { shareSave } from "./account.js";
import { setOrMakeRoom } from "./store.js";
import type { App, Parts } from "./state.js";

export function createSave(app: App, ui: Parts) {
  function save() {
    if (!app.game || app.game.s.clock.phase === "newgame") return false;
    app.savedAt = performance.now();
    const ok = setOrMakeRoom(SAVE_KEY, serialize(app.game.s));
    if (!ok && !app.saveWarned) {
      app.saveWarned = true;
      ui.toasts.toast(
        "Can't save on this device right now (storage is full or blocked). Keep this tab open.",
        "bad",
        "alert",
      );
    }
    if (ok) {
      app.saveWarned = false;
      shareSave(app.game.s);
    }
    return ok;
  }
  addEventListener("visibilitychange", () => {
    if (
      document.visibilityState !== "hidden" ||
      !app.game ||
      app.mode !== "play"
    )
      return;
    save();
    // (only where the dock has a play button: the weigh-off, Halloween and winter wait for taps anyway)
    if (app.game.s.clock.speed > 0 && speedRules(app.game.s).speeds.length) {
      app.api.dispatch({ type: "clock/pause", on: true });
      app.pausedByHide = true;
    }
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && app.pausedByHide) {
      app.pausedByHide = false;
      ui.toasts.toast(
        "Paused while you were away. Tap play when ready.",
        "",
        "pause",
      );
    }
  });
  addEventListener("pagehide", () => save());
  return save;
}
