import { UI } from "../registry/ui.js";
import { uiState } from "./shared.js";
import { titleUI } from "./lifecycle/title.js";
import { controlsUI } from "./lifecycle/controls.js";
import { bannersUI } from "./lifecycle/banners.js";
import { dialogueUI } from "./dialogue.js";
import { feedbackUI } from "./feedback.js";
import { hudUI } from "./hud.js";
import { journalUI } from "./journal.js";
import { mapsUI } from "./maps/object.js";
import { menuEndingUI } from "./menu-ending.js";
import { touchDebugUI } from "./touch-debug.js";
import { frameUI } from "./frame/frame.js";

// Fills the UI object with the state and every panel's methods. Boot calls it once, before
// any code reads UI.
export function assembleUI(): void {
  Object.assign(
    UI,
    uiState,
    titleUI,
    controlsUI,
    bannersUI,
    dialogueUI,
    feedbackUI,
    hudUI,
    journalUI,
    mapsUI,
    menuEndingUI,
    touchDebugUI,
    frameUI,
  );
}
