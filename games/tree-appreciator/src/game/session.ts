import { Sound } from "../sound/index.js";
import { resetView } from "./camera.js";
import { hideCard } from "./card.js";
import { el } from "./dom.js";
import { closeModals } from "./guide.js";
import { renderHints, renderScore } from "./hud.js";
import { beginPlay, startLevel } from "./levels.js";
import { transitionTo } from "./transition.js";
import { newSave } from "./save.js";
import { Game, persist, view } from "./state.js";
import { setGrowTween } from "./trees.js";

/* ---------------- a walk: starting, and starting over ---------------- */
const TITLE_FADE_MS = 700;
const REGROW_SECONDS = 0.55;
const GROW_SECONDS = 3.2;

/** Replaces the save with a fresh one; only the sound setting carries over. */
export function newWalk(): void {
  const muted = Game.save.muted;
  Game.save = newSave();
  Game.save.muted = muted;
  persist();
  renderScore();
  renderHints();
}

/** Leaves the title and grows the current pair. */
export function beginGame(): void {
  if (Game.mode !== "title") return;
  Sound.init();
  Sound.setMuted(Game.save.muted);
  Sound.resume();
  if (Game.level) Sound.setScene(Game.level.mood);
  el.title.classList.add("gone");
  setTimeout(() => {
    el.title.hidden = true;
  }, TITLE_FADE_MS);
  el.app.classList.remove("single", "titlemode");
  resetView();
  view.tpx = 0;
  view.tpy = 0;
  view.tzoom = 1;
  if (Game.level && Game.level.no !== Game.save.level) {
    // the title showed an old tree; grow the current one
    transitionTo(() => startLevel(Game.save.level));
    return;
  }
  Game.mode = "growing";
  // both trees grow again, together, from the same seed
  setGrowTween(
    0,
    REGROW_SECONDS,
    () => {
      Sound.grow();
      setGrowTween(1, GROW_SECONDS, () => {
        if (Game.mode === "growing") beginPlay();
      });
    },
    (k) => k * k,
  );
}

/** Confirmed reset: drops any card or quiz and restarts at the first pair. */
export function resetWalk(): void {
  closeModals();
  hideCard();
  el.quizbar.hidden = true;
  el.app.classList.remove("quizmode");
  Game.quiz = null;
  newWalk();
  transitionTo(() => startLevel(1));
}
