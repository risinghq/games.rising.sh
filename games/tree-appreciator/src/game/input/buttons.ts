import { Sound } from "../../sound/index.js";
import { computeLayout, resetView } from "../camera.js";
import { linger } from "../card.js";
import { el } from "../dom.js";
import {
  closeModals,
  openGuide,
  openHelp,
  setTab,
  toggleSound,
} from "../guide.js";
import { hideCoach } from "../hud.js";
import { nextPair } from "../pairing.js";
import { useHint } from "../noticing.js";
import { beginGame, newWalk, resetWalk } from "../session.js";
import { Game } from "../state.js";

/* ---------------- buttons and window events ---------------- */
function onClick(
  button: HTMLElement,
  action: () => void,
  { tick = false } = {},
): void {
  button.addEventListener("click", () => {
    if (tick) Sound.tick();
    action();
  });
}

function bindModals(): void {
  onClick(el.openGuide, () => openGuide(), { tick: true });
  onClick(el.openHelp, openHelp, { tick: true });
  onClick(el.guideClose, closeModals);
  onClick(el.helpClose, closeModals);
  for (const modal of [el.guide, el.help])
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModals();
    });
  for (const tab of el.guide.querySelectorAll<HTMLElement>(".tab"))
    onClick(tab, () => setTab(tab.dataset.tab ?? "kinds"));
  onClick(el.resetBtn, () => {
    el.resetConfirm.hidden = false;
  });
  onClick(el.resetNo, () => {
    el.resetConfirm.hidden = true;
  });
  onClick(el.resetYes, resetWalk);
}

function bindWindow(): void {
  window.addEventListener("resize", computeLayout);
  document.addEventListener("visibilitychange", () => {
    if (!Sound.ctx) return;
    if (document.hidden) Sound.ctx.suspend();
    else if (!Game.save.muted) Sound.ctx.resume();
  });
}

export function bindButtons(): void {
  onClick(el.hint, useHint, { tick: true });
  onClick(el.recenter, resetView, { tick: true });
  onClick(el.sound, toggleSound);
  onClick(el.next, nextPair, { tick: true });
  onClick(el.lingerBtn, linger, { tick: true });
  onClick(el.coachBtn, hideCoach);
  onClick(el.begin, beginGame);
  onClick(el.newWalk, () => {
    newWalk();
    beginGame();
  });
  bindModals();
  bindWindow();
}
