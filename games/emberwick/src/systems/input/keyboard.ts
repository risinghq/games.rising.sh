import { CAM } from "../../registry/cam.js";
import { CAMERA_TURN_STEP, KEYS, zoomCamera } from "./state.js";
import { castSpellKey, dash } from "./actions.js";
import { interact } from "../interaction.js";
import { $ } from "../../core/dom.js";
import { UI } from "../../registry/ui.js";
import { DLG, dlgAdvance, pickChoice } from "../../dialog/dialogue.js";
import { SCENE } from "../../registry/cutscene.js";
import { EDITOR } from "../../registry/editor.js";

const ARROW_AND_SPACE_KEYS = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
];
const DIGIT_KEY = /^(Digit|Numpad)[1-9]$/;
const SPELL_DIGIT_KEY = /^(Digit|Numpad)[1-4]$/;
const KEY_ZOOM_IN = 0.88;
const KEY_ZOOM_OUT = 1.12;

function isTextField(target: EventTarget | null): boolean {
  return (
    !!target && /INPUT|TEXTAREA|SELECT/.test((target as HTMLElement).tagName)
  );
}

function isButton(target: EventTarget | null): boolean {
  return !!target && (target as HTMLElement).tagName === "BUTTON";
}

export function onKeyDown(e: KeyboardEvent) {
  if (isTextField(e.target)) return;
  if (EDITOR.active) return;
  if (isButton(e.target) && (e.code === "Space" || e.code === "Enter")) return;
  if (CAM.intro) {
    if (e.code === "Enter") {
      e.preventDefault();
      $("go").click();
    }
    return;
  }
  if (UI.modalOpen()) {
    const closesModal =
      e.code === "Escape" ||
      (e.code === "KeyJ" && !$("journal").hidden) ||
      (e.code === "KeyM" && !$("worldmap").hidden);
    if (closesModal) {
      e.preventDefault();
      UI.closeModals();
    }
    return;
  }
  if (!$("ending").hidden) return;
  KEYS.add(e.code);
  if (ARROW_AND_SPACE_KEYS.includes(e.code)) e.preventDefault();
  if (DLG.active) {
    onDialogueKey(e);
    return;
  }
  if (e.code === "Escape") {
    UI.openMenu();
    return;
  }
  if (e.code === "KeyJ") {
    UI.openJournal();
    return;
  }
  if (e.code === "KeyM") {
    UI.openMap();
    return;
  }
  if (e.code === "Backquote") UI.togglePanel();
  if (SCENE.active) return;
  onWorldKey(e);
}

// Up and down move through the choices, a digit picks one, and F, E, Space or Enter advance.
function onDialogueKey(e: KeyboardEvent) {
  const choices = DLG.choices;
  if (choices) {
    const count = choices.list.length;
    if (e.code === "ArrowUp" || e.code === "KeyW") {
      DLG.sel = (DLG.sel + count - 1) % count;
      UI.selChoice();
    }
    if (e.code === "ArrowDown" || e.code === "KeyS") {
      DLG.sel = (DLG.sel + 1) % count;
      UI.selChoice();
    }
    if (DIGIT_KEY.test(e.code)) pickChoice(+e.code.slice(-1) - 1);
  }
  const advances =
    e.code === "KeyF" ||
    e.code === "Space" ||
    e.code === "Enter" ||
    e.code === "KeyE";
  if (advances && !e.repeat) {
    e.preventDefault();
    dlgAdvance();
  }
}

function onWorldKey(e: KeyboardEvent) {
  if (e.code === "KeyQ") CAM.yawT -= CAMERA_TURN_STEP;
  if (e.code === "KeyE") CAM.yawT += CAMERA_TURN_STEP;
  if ((e.code === "KeyF" || e.code === "Enter") && !e.repeat) {
    e.preventDefault();
    interact();
  }
  if (e.code === "Space" && !e.repeat) dash();
  if (SPELL_DIGIT_KEY.test(e.code) && !e.repeat)
    castSpellKey(+e.code.slice(-1));
  if (e.code === "KeyC") UI.toggleCutaway();
  if (e.code === "Equal" || e.code === "NumpadAdd") zoomCamera(KEY_ZOOM_IN);
  if (e.code === "Minus" || e.code === "NumpadSubtract")
    zoomCamera(KEY_ZOOM_OUT);
}
