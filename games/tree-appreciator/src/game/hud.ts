import { fmtInt, pad3 } from "../util.js";
import { el } from "./dom.js";
import { Game } from "./state.js";

/* ---------------- scoring + interface ---------------- */
export const LEAF_SVG =
  '<svg viewBox="0 0 24 24"><path class="lf" d="M12 2.6C17.6 6.1 19.1 11.2 16.7 15.9 15.3 18.7 12 21.6 12 21.6S8.7 18.7 7.3 15.9C4.9 11.2 6.4 6.1 12 2.6Z"/><path d="M12 7v14" fill="none" stroke="currentColor" stroke-width="1" opacity=".45"/></svg>';

/** Three leaves, the first `lit` of them filled. */
export function leafRating(lit: number): string {
  return [0, 1, 2]
    .map((i) => `<span class="${i < lit ? "on" : ""}">${LEAF_SVG}</span>`)
    .join("");
}

export function addScore(n: number): void {
  const before = Game.save.score;
  Game.save.score = Math.max(0, Game.save.score + n);
  Game.levelScore += Game.save.score - before;
  renderScore(true);
}

export function renderScore(bump = false): void {
  el.score.textContent = fmtInt(Game.save.score);
  if (bump) {
    el.score.classList.remove("bump");
    void el.score.offsetWidth;
    el.score.classList.add("bump");
  }
}

export function renderProgress(): void {
  const L = Game.level;
  if (!L) return;
  el.leafmarks.innerHTML = L.diffs
    .map(
      (_, i) =>
        `<span class="${i < Game.found ? "on" : ""}">${LEAF_SVG}</span>`,
    )
    .join("");
  el.progText.innerHTML = `${Game.found} of ${L.diffs.length} <span class="of">noticed</span>`;
}

export function renderHints(): void {
  const h = Game.save.hints;
  el.seeds.innerHTML = Array.from(
    { length: 5 },
    (_, i) => `<i class="${i < h ? "" : "off"}"></i>`,
  ).join("");
  el.hint.setAttribute("aria-label", `Hint, ${h} left`);
  el.hintLbl.textContent = "Hint";
  el.seeds.hidden = false;
  el.hint.classList.remove("is-next");
}

export function renderSpecimen(): void {
  const L = Game.level;
  if (!L) return;
  el.specNo.textContent = "No. " + pad3(L.no);
  el.specName.innerHTML = `<i>${L.names.latin}</i> ‘${L.names.cultivar}’`;
  el.specCommon.textContent = `${L.names.common} · ${L.names.locality}`;
}

export function toast(html: string, cls = "", ms = 3200): void {
  const t = document.createElement("div");
  t.className = "toast " + cls;
  t.innerHTML = html;
  el.toasts.appendChild(t);
  while (el.toasts.children.length > 2) el.toasts.firstElementChild?.remove();
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 520);
  }, ms);
}

export function toastPlain(text: string, ms = 2600): void {
  toast(
    `<span class="t-text" style="color:var(--ink)">${text}</span>`,
    "plain",
    ms,
  );
}

const COUNT_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five"];

export function showCoach(): void {
  const n = Game.level?.diffs.length ?? 0;
  el.coachText.textContent = `${COUNT_WORDS[n] ?? n} small things differ between them. Tap one in either tree when you spot it.`;
  el.coach.hidden = false;
}

export function hideCoach(): void {
  el.coach.hidden = true;
}
