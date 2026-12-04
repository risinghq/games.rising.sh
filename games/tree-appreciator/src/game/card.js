import { KIND } from "../data.js";
import { LEAF_SVG } from "./hud.js";
import { Game, el } from "./state.js";
import { fmtInt, fmtTime, pad3 } from "../util.js";

/* ---------------- results card ---------------- */
export function showCard() {
  const { L, secs, leaves } = Game.cardData;
  el.cardNo.textContent = "No. " + pad3(L.no);
  el.cardName.innerHTML = `<i>${L.names.latin}</i> ‘${L.names.cultivar}’`;
  el.cardCommon.textContent = L.names.common;
  el.cardLoc.textContent = L.names.locality;
  el.cardFound.textContent = `${L.diffs.length} of ${L.diffs.length} differences`;
  el.cardTime.textContent = fmtTime(secs);
  el.cardMiss.textContent =
    Game.misses +
    (Game.hintsUsed
      ? `, with ${Game.hintsUsed} hint${Game.hintsUsed > 1 ? "s" : ""}`
      : "");
  const sorted = L.diffs
    .slice()
    .sort((a, b) => a.letter.localeCompare(b.letter));
  el.cardNotes.innerHTML = sorted
    .map(
      (d) =>
        `<li><b>${d.letter}</b><span>${d.name || KIND[d.kind].name}</span></li>`,
    )
    .join("");
  el.cardRating.innerHTML = [0, 1, 2]
    .map((i) => `<span class="${i < leaves ? "on" : ""}">${LEAF_SVG}</span>`)
    .join("");
  el.cardRating.setAttribute("aria-label", `${leaves} of 3 leaves`);
  el.cardStamp.textContent = ["Noted", "Noted", "Attentive", "Keen eye"][
    leaves
  ];
  el.cardPts.textContent = "+" + fmtInt(Game.levelScore);
  el.cardDate.textContent = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  el.card.hidden = false;
  Game.mode = "card";
  if (Game.pendingThumb) {
    Game.captureThumb = Game.pendingThumb;
    Game.pendingThumb = null;
  }
  setTimeout(() => el.next.focus(), 50);
}
export function hideCard() {
  el.card.hidden = true;
}
export function linger() {
  hideCard();
  Game.mode = "admire";
  Game.lastInput = Game.time;
  el.hintLbl.textContent = "Next pair";
  el.seeds.hidden = true;
  el.hint.classList.add("is-next");
  el.hint.setAttribute("aria-label", "Next pair");
}
