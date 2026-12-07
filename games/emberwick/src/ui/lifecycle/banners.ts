import { R } from "../../core/shared.js";
import type { ActorEntity } from "../../chars/types.js";
import type { Character } from "../../chars/character.js";
import { PARTY } from "../../registry/placement.js";
import { TIME } from "../../registry/time-keys.js";
import { CUT } from "../../systems/cutaway.js";
import { curly } from "../shared.js";
import { $ } from "../../core/dom.js";
import { BANTER } from "../support.js";
import { UI } from "../../registry/ui.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../registry/cutscene.js";

const BANNER_SECONDS = 3.6;
const QUICK_BANNER_SECONDS = 2.2;
const TIME_OF_DAY_STOPS_HOURS = [6.3, 12, 18.1, 22.5] as const;

export const bannersUI = {
  toggleCutaway() {
    CUT.enabled = !CUT.enabled;
    $("tCut").setAttribute("aria-pressed", String(CUT.enabled));
    UI.toast(
      "View",
      CUT.enabled
        ? "Walls between you and the camera fade away."
        : "Walls, floors and roofs stay solid.",
      "info",
      2,
    );
  },

  togglePanel() {
    const panel = $("panel");
    panel.hidden = !panel.hidden;
  },

  cycleTime() {
    const currentHour = TIME.h;
    TIME.h =
      TIME_OF_DAY_STOPS_HOURS.find(
        (stopHour) => stopHour > currentHour + 0.05,
      ) ?? TIME_OF_DAY_STOPS_HOURS[0];
  },

  showBanner(name: string, subtitle: string, quick?: boolean) {
    $("bannerName").textContent = name;
    $("bannerSub").textContent = subtitle;
    const banner = $("banner");
    banner.classList.remove("show");
    void banner.offsetWidth; // forces a reflow so the show animation restarts
    banner.classList.add("show");
    UI.bannerT = quick ? QUICK_BANNER_SECONDS : BANNER_SECONDS;
  },

  partyBanter(building: { id?: string }) {
    const lines = BANTER[building.id!];
    if (!lines || DLG.active || SCENE.active) return;
    const firstSpeaker = R() < 0.5 ? 1 : 2;
    const secondSpeaker = 3 - firstSpeaker;
    const firstLine = lines[firstSpeaker - 1];
    const secondLine = lines[secondSpeaker - 1];
    if (firstLine)
      setTimeout(() => UI.bubble(PARTY[firstSpeaker], firstLine, 3.6), 900);
    if (secondLine && R() < 0.6)
      setTimeout(() => UI.bubble(PARTY[secondSpeaker], secondLine, 3.6), 4300);
  },

  bubble(speaker: ActorEntity | undefined, text: string, durationSeconds = 3) {
    if (!speaker || !text) return;
    for (const bubble of UI.bubbles)
      if (bubble.c === speaker) bubble.el.remove();
    UI.bubbles = UI.bubbles.filter(
      (bubble: { c: ActorEntity }) => bubble.c !== speaker,
    );
    const element = document.createElement("div");
    element.className =
      "bubble" + (PARTY.includes(speaker as Character) ? " party" : "");
    element.textContent = curly(text);
    $("bubbles").appendChild(element);
    UI.bubbles.push({ c: speaker, el: element, t: durationSeconds });
  },
};
