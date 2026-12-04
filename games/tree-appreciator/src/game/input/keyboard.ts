import { clamp } from "../../util.js";
import { clampView, resetView } from "../camera.js";
import { linger } from "../card.js";
import { el } from "../dom.js";
import { closeModals, toggleSound } from "../guide.js";
import { nextPair } from "../pairing.js";
import { useHint } from "../noticing.js";
import { Game, view } from "../state.js";

/* ---------------- keyboard ---------------- */
const TURN_STEP = 0.22;
const TILT_STEP = 0.08;
const ZOOM_STEP = 1.2;

const tilt = (delta: number): void => {
  view.tel = clamp(view.tel + delta, -0.06, 0.95);
};

const zoom = (factor: number): void => {
  view.tzoom *= factor;
  clampView();
};

/** Runs the key's action and returns whether the key was one of ours. */
function act(key: string): boolean {
  switch (key) {
    case "ArrowLeft":
      view.taz += TURN_STEP;
      return true;
    case "ArrowRight":
      view.taz -= TURN_STEP;
      return true;
    case "ArrowUp":
      tilt(TILT_STEP);
      return true;
    case "ArrowDown":
      tilt(-TILT_STEP);
      return true;
    case "+":
    case "=":
      zoom(1 / ZOOM_STEP);
      return true;
    case "-":
    case "_":
      zoom(ZOOM_STEP);
      return true;
    case "h":
    case "H":
      useHint();
      return true;
    case "r":
    case "R":
      resetView();
      return true;
    case "m":
    case "M":
      toggleSound();
      return true;
    case "Enter":
      if (Game.mode !== "admire") return false;
      nextPair();
      return true;
    default:
      return false;
  }
}

function onKeyDown(e: KeyboardEvent): void {
  if (!el.guide.hidden || !el.help.hidden) {
    if (e.key === "Escape") closeModals();
    return;
  }
  if (!el.card.hidden) {
    if (e.key === "Escape") {
      e.preventDefault();
      linger();
    }
    return;
  }
  if (e.target instanceof Element && e.target.closest("input, textarea"))
    return;
  if (!act(e.key)) return;
  if (e.key.startsWith("Arrow")) e.preventDefault();
  Game.lastInput = Game.time;
}

export function bindKeyboard(): void {
  window.addEventListener("keydown", onKeyDown);
}
