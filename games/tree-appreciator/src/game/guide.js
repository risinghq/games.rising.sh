import { KINDS, KIND_CATS } from "../data.js";
import { LEAF_SVG } from "./hud.js";
import { Game, el, persist } from "./state.js";
import { Sound } from "../sound/index.js";
import { pad3 } from "../util.js";

/* ---------------- field guide ---------------- */
function renderGuide() {
  const g = Game.save.guide;
  const seen = KINDS.filter((k) => g[k.id]).length;
  el.guideCount.textContent = `${seen} of ${KINDS.length} kinds noticed`;
  let html = "";
  let no = 0;
  for (const [cat, title] of KIND_CATS) {
    html += `<section class="chapter"><h3>${title}</h3><div class="kinds">`;
    for (const k of KINDS.filter((x) => x.cat === cat)) {
      no++;
      const n = g[k.id] || 0;
      html += `<div class="kind ${n ? "seen" : "unseen"}"><span class="k-no"><span>No. ${String(no).padStart(2, "0")}</span><span>${n ? (n === 1 ? "noticed once" : `noticed ${n} times`) : ""}</span></span><span class="k-name">${k.name}</span><span class="k-line">${n ? k.line : "Not yet noticed."}</span></div>`;
    }
    html += "</div></section>";
  }
  el.guideKinds.innerHTML = html;
  const herb = Game.save.herb.slice().reverse();
  el.guideHerb.innerHTML = herb.length
    ? `<div class="herb">${herb
        .map(
          (h) => `
    <div class="spec-card">${h.thumb ? `<img src="${h.thumb}" alt="${h.latin}, specimen ${h.no}">` : '<div class="ph"></div>'}
      <span class="sc-no">No. ${pad3(h.no)} · ${h.mood}</span>
      <span class="sc-name">${h.latin} ‘${h.cv}’</span>
      <span class="rating">${[0, 1, 2].map((i) => `<span class="${i < h.leaves ? "on" : ""}">${LEAF_SVG}</span>`).join("")}</span>
    </div>`,
        )
        .join("")}</div>`
    : '<p class="empty">Nothing pressed yet. Finish a pair and it will be kept here.</p>';
}
export function openGuide(tab) {
  renderGuide();
  setTab(tab || "kinds");
  el.guide.hidden = false;
  Game.modalPrev = document.activeElement;
  el.guideClose.focus();
}
export function setTab(tab) {
  for (const b of el.guide.querySelectorAll(".tab")) {
    const on = b.dataset.tab === tab;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-selected", on);
  }
  el.guideKinds.hidden = tab !== "kinds";
  el.guideHerb.hidden = tab !== "herb";
}
export function closeModals() {
  el.guide.hidden = true;
  el.help.hidden = true;
  el.resetConfirm.hidden = true;
  if (Game.modalPrev && Game.modalPrev.focus) Game.modalPrev.focus();
}
export function openHelp() {
  const s = Game.save;
  el.helpWalk.textContent = `Progress is kept in this browser. You are on specimen No. ${pad3(s.level)}, with ${s.herb.length} pressed and ${Object.keys(s.guide).length} of ${KINDS.length} kinds in your field guide.`;
  el.help.hidden = false;
  Game.modalPrev = document.activeElement;
  el.helpClose.focus();
}
export function setSoundIcon() {
  const m = Game.save.muted;
  el.sound.querySelector(".snd-on").style.display = m ? "none" : "";
  el.sound.querySelector(".snd-off").style.display = m ? "" : "none";
  el.sound.setAttribute("aria-label", m ? "Turn sound on" : "Turn sound off");
}
export function toggleSound() {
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
