import { renderer } from "../../registry/scene.js";
import { CAM } from "../../registry/cam.js";
import { $ } from "../../core/dom.js";
import { UI } from "../../registry/ui.js";
import { clearSave, readSave, saveGame } from "../../state.js";
import { AUDIO } from "../../audio/audio.js";
import { QUESTS } from "../../registry/quests.js";
import { startGame } from "../../scenes/lifecycle.js";

const NEW_GAME_CONFIRM_MS = 3000;
const HELP_TUCK_DELAY_MS = 60000;

function formatSaveTime(hours: number): string {
  const wholeHours = Math.floor(hours);
  const minutes = Math.floor((hours % 1) * 60);
  return `${String(wholeHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function describeSave(save: { q?: { main?: number }; time?: number }): string {
  const mainStage = save.q?.main ?? 0;
  const stageName = QUESTS.main?.stages[mainStage]?.short || "Harvest Eve";
  return `${stageName} · ${formatSaveTime(save.time || 17)}`;
}

// The first click arms the button; a second click within the window erases the save.
function armNewGameButton(newGameButton: HTMLElement): void {
  newGameButton.hidden = false;
  newGameButton.onclick = () => {
    if (newGameButton.dataset.armed) {
      clearSave();
      UI.begin(null);
      return;
    }
    newGameButton.dataset.armed = "1";
    newGameButton.textContent = "Start over? Click again";
    setTimeout(() => {
      delete newGameButton.dataset.armed;
      newGameButton.textContent = "New game";
    }, NEW_GAME_CONFIRM_MS);
  };
}

function tuckHelpAfterDelay(): void {
  setTimeout(() => {
    if ($("help").classList.contains("open")) return;
    $("help").classList.add("tucked");
    $("helpToggle").classList.add("show");
  }, HELP_TUCK_DELAY_MS);
}

export const titleUI = {
  status(message: string) {
    $("status").textContent = message;
  },

  ready() {
    const goButton = $("go") as HTMLButtonElement;
    const save = readSave();
    goButton.disabled = false;
    $("goEdit").hidden = false;
    $("goRestore").hidden = false;
    if (save) {
      goButton.textContent = "Continue";
      goButton.title = describeSave(save);
      UI.status(`Saved: ${goButton.title}`);
      armNewGameButton($("goNew"));
      goButton.onclick = () => UI.begin(save);
    } else {
      goButton.textContent = "Begin";
      UI.status("");
      goButton.onclick = () => UI.begin(null);
    }
    goButton.focus({ preventScroll: true });
  },

  begin(save: { q?: { main?: number }; time?: number } | null) {
    if (!CAM.intro || ($("go") as HTMLButtonElement).disabled) return;
    AUDIO.init();
    CAM.intro = false;
    $("intro").classList.add("gone");
    $("hud").classList.remove("off");
    renderer.domElement.focus?.({ preventScroll: true });
    startGame(save);
    tuckHelpAfterDelay();
  },

  toTitle() {
    saveGame(true);
    location.reload();
  },
};
