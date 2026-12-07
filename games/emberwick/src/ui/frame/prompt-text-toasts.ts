// ---- frame: interaction prompt, typewriter and toasts ------------------------------------------------------------------------------
import { CAM } from "../../systems/camera.js";
import { INTERACT } from "../../systems/interaction-state.js";
import { $ } from "../shared.js";
import { UI } from "../compose.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../dialog/scene.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";

const FRAME_TYPEWRITER_CHARS_PER_SECOND = 72,
  FRAME_TOAST_FADE_SECONDS = 0.5;

// Writes a value into an element only when it changed, remembering the last value on UI.
function frameSetCached(
  cache: "_pv" | "_pn" | "_pt",
  id: string,
  value: string | undefined,
) {
  if (UI[cache] === value) return;
  $(id).textContent = value ?? "";
  UI[cache] = value;
}

export function frameUpdatePrompt() {
  const prompt = $("prompt"),
    target = INTERACT.cur,
    blocked = DLG.active || SCENE.active || CAM.intro || COMBAT.down;
  if (!target || blocked) {
    prompt.hidden = true;
    return;
  }
  prompt.hidden = false;
  frameSetCached("_pv", "promptVerb", target.verb);
  frameSetCached("_pn", "promptName", target.name);
  frameSetCached("_pt", "promptTitle", target.title || "");
}

export function frameUpdateTypewriter(dt: number) {
  const typing = UI.dlgTyping;
  if (!typing) return;
  typing.acc += dt * FRAME_TYPEWRITER_CHARS_PER_SECOND;
  const shown = Math.min(typing.text.length, Math.floor(typing.acc));
  typing.el.textContent = typing.text.slice(0, shown);
  if (shown >= typing.text.length) UI.dlgTyping = null;
}

export function frameUpdateToasts(dt: number) {
  for (let i = UI.toasts.length - 1; i >= 0; i--) {
    const toast = UI.toasts[i]!;
    toast.t -= dt;
    if (toast.t < FRAME_TOAST_FADE_SECONDS && !toast.out) {
      toast.out = true;
      toast.el.classList.add("out");
    }
    if (toast.t <= 0) {
      toast.el.remove();
      UI.toasts.splice(i, 1);
    }
  }
}
