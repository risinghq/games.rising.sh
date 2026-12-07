import { clamp } from "../core/shared.js";
import { curly } from "./shared.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import { AUDIO } from "../audio/audio.js";

export const feedbackUI = {
  // ---- toasts, screen effects ------------------------------------------------------------------------------
  toast(title: string, text: string, kind = "info", dur = 4) {
    const wrap = $("toasts");
    if (
      UI.toasts.some(
        (t: { title: string; text: string }) =>
          t.title === title && t.text === text,
      )
    )
      return;
    const el = document.createElement("div");
    el.className = "toast " + kind;
    const b = document.createElement("b");
    b.textContent = curly(title);
    el.appendChild(b);
    const s = document.createElement("span");
    s.textContent = curly(text);
    el.appendChild(s);
    wrap.appendChild(el);
    const t = { el, title, text, t: dur + Math.min(3, text.length / 40) };
    UI.toasts.push(t);
    while (UI.toasts.length > 4) {
      const o = UI.toasts.shift();
      o!.el.remove();
    }
    if (kind === "quest" || kind === "done") AUDIO.quest?.();
    if (kind === "spark") AUDIO.spark?.();
    if (kind === "spell") AUDIO.chime?.(5);
  },
  letterbox(on: boolean) {
    $("letterbox").classList.toggle("on", !!on);
    $("hud").classList.toggle("cine", !!on);
  },
  fade(to: number, sec = 0.6) {
    const f = $("fader");
    f.style.transition = `opacity ${sec}s`;
    f.style.opacity = String(to);
    f.style.pointerEvents = to > 0.5 ? "auto" : "none";
  },
  vision(on: boolean) {
    $("vision").classList.toggle("on", !!on);
  },
  flash(kind: string) {
    if (kind === "flame") {
      const f = $("flameFill").parentElement!.parentElement!;
      f.classList.remove("low");
      void f.offsetWidth;
      f.classList.add("low");
      setTimeout(() => f.classList.remove("low"), 900);
    }
  },
  boss(on: boolean, k = 1, name?: string) {
    const b = $("bossbar");
    b.hidden = !on;
    if (name) b.querySelector(".bossname")!.textContent = name;
    $("bossHp").style.width = (clamp(k, 0, 1) * 100).toFixed(1) + "%";
  },
};
