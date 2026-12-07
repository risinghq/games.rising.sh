import "./guide.css";
import { KINDS, KIND_CATS } from "../data/index.js";
import { Sound } from "../sound/index.js";
import { pad3 } from "../util.js";
import { el } from "./dom.js";
import { leafRating } from "./hud.js";
import type { HerbEntry } from "./save.js";
import { Game, persist } from "./state.js";

/* ---------------- field guide and help ---------------- */
type GuideTab = "kinds" | "herb";

function kindsHtml(seen: Record<string, number>): string {
  let no = 0;
  return KIND_CATS.map(([cat, title]) => {
    const cards = KINDS.filter((k) => k.cat === cat)
      .map((k) => {
        no++;
        const n = seen[k.id] ?? 0;
        const count = n === 1 ? "noticed once" : `noticed ${n} times`;
        return `<div class="kind ${n ? "seen" : "unseen"}"><span class="k-no"><span>No. ${String(no).padStart(2, "0")}</span><span>${n ? count : ""}</span></span><span class="k-name">${k.name}</span><span class="k-line">${n ? k.line : "Not yet noticed."}</span></div>`;
      })
      .join("");
    return `<section class="chapter"><h3>${title}</h3><div class="kinds">${cards}</div></section>`;
  }).join("");
}

function herbCardHtml(h: HerbEntry): string {
  const picture = h.thumb
    ? `<img src="${h.thumb}" alt="${h.latin}, specimen ${h.no}">`
    : '<div class="ph"></div>';
  return `
    <div class="spec-card">${picture}
      <span class="sc-no">No. ${pad3(h.no)} · ${h.mood}</span>
      <span class="sc-name">${h.latin} ‘${h.cv}’</span>
      <span class="rating">${leafRating(h.leaves)}</span>
    </div>`;
}

function renderGuide(): void {
  const seen = KINDS.filter((k) => Game.save.guide[k.id]).length;
  el.guideCount.textContent = `${seen} of ${KINDS.length} kinds noticed`;
  el.guideKinds.innerHTML = kindsHtml(Game.save.guide);
  const herb = Game.save.herb.slice().reverse();
  el.guideHerb.innerHTML = herb.length
    ? `<div class="herb">${herb.map(herbCardHtml).join("")}</div>`
    : '<p class="empty">Nothing pressed yet. Finish a pair and it will be kept here.</p>';
}

export function openGuide(tab: GuideTab = "kinds"): void {
  renderGuide();
  setTab(tab);
  el.guide.hidden = false;
  Game.modalPrev = document.activeElement;
  el.guideClose.focus();
}

export function setTab(tab: string): void {
  for (const b of el.guide.querySelectorAll<HTMLElement>(".tab")) {
    const on = b.dataset.tab === tab;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-selected", String(on));
  }
  el.guideKinds.hidden = tab !== "kinds";
  el.guideHerb.hidden = tab !== "herb";
}

export function closeModals(): void {
  el.guide.hidden = true;
  el.help.hidden = true;
  el.resetConfirm.hidden = true;
  if (Game.modalPrev instanceof HTMLElement) Game.modalPrev.focus();
}

export function openHelp(): void {
  const s = Game.save;
  el.helpWalk.textContent = `Progress is kept in this browser. You are on specimen No. ${pad3(s.level)}, with ${s.herb.length} pressed and ${Object.keys(s.guide).length} of ${KINDS.length} kinds in your field guide.`;
  el.help.hidden = false;
  Game.modalPrev = document.activeElement;
  el.helpClose.focus();
}

export function setSoundIcon(): void {
  const muted = Game.save.muted;
  const icon = (cls: string): HTMLElement =>
    el.sound.querySelector<HTMLElement>(cls)!;
  icon(".snd-on").style.display = muted ? "none" : "";
  icon(".snd-off").style.display = muted ? "" : "none";
  el.sound.setAttribute(
    "aria-label",
    muted ? "Turn sound on" : "Turn sound off",
  );
}

export function toggleSound(): void {
  Game.save.muted = !Game.save.muted;
  Sound.setMuted(Game.save.muted);
  setSoundIcon();
  persist();
  if (!Game.save.muted) {
    Sound.init();
    Sound.resume();
    if (Game.level) Sound.setScene(Game.level.mood);
  }
}
