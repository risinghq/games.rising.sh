import { KIND } from "../data/index.js";
import { fmtInt, fmtTime, pad3 } from "../util.js";
import { el } from "./dom.js";
import { leafRating } from "./hud.js";
import { Game } from "./state.js";

/* ---------------- results card ---------------- */
const STAMPS = ["Noted", "Noted", "Attentive", "Keen eye"];

export function showCard(): void {
  const data = Game.cardData;
  if (!data) return;
  const { L, secs, leaves } = data;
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
        `<li><b>${d.letter}</b><span>${d.name || KIND[d.kind]!.name}</span></li>`,
    )
    .join("");
  el.cardRating.innerHTML = leafRating(leaves);
  el.cardRating.setAttribute("aria-label", `${leaves} of 3 leaves`);
  el.cardStamp.textContent = STAMPS[leaves] ?? "Noted";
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

export function hideCard(): void {
  el.card.hidden = true;
}

/** Closes the card and lets the player keep looking at the finished pair. */
export function linger(): void {
  hideCard();
  Game.mode = "admire";
  Game.lastInput = Game.time;
  el.hintLbl.textContent = "Next pair";
  el.seeds.hidden = true;
  el.hint.classList.add("is-next");
  el.hint.setAttribute("aria-label", "Next pair");
}
