// The card for a shiny pumpkin: its shape in sparkling art above the generic card.
import { el } from "../dom.js";
import { registerCard } from "../registry.js";
import { genericCard } from "../cards.js";
import { own } from "../../sim/util.js";

const STEM =
  'stroke="#6e6a3e" stroke-width="5" fill="none" stroke-linecap="round"';
const SHINY_ART = {
  sphere: `<circle cx="50" cy="56" r="30" fill="#e0843a"/><path d="M50 26c-2-6 1-11 6-13" ${STEM}/>`,
  heart: `<path d="M50 86C20 66 16 46 30 36c9-6 16-2 20 6 4-8 11-12 20-6 14 10 10 30-20 50z" fill="#e0843a"/><path d="M50 40c-1-8 2-14 8-16" ${STEM}/>`,
  smiley: `<ellipse cx="50" cy="58" rx="33" ry="27" fill="#e0843a"/><path d="M34 62q16 14 32 0" stroke="#8a4a1e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M50 31c-1-7 2-12 7-14" ${STEM}/>`,
  twins: `<ellipse cx="36" cy="60" rx="22" ry="20" fill="#e0843a"/><ellipse cx="64" cy="60" rx="22" ry="20" fill="#d8762c"/><path d="M50 40c-1-7 2-12 7-14" ${STEM}/>`,
  beak: `<ellipse cx="44" cy="58" rx="26" ry="24" fill="#e0843a"/><path d="M62 50l30 10-30 10z" fill="#e5c66b"/><path d="M44 34c-1-7 2-12 7-14" ${STEM}/>`,
  weighmaster: `<ellipse cx="50" cy="58" rx="33" ry="27" fill="#e0843a"/><circle cx="39" cy="52" r="3" fill="#3a2f28"/><circle cx="61" cy="52" r="3" fill="#3a2f28"/><path d="M38 68h24" stroke="#3a2f28" stroke-width="4" stroke-linecap="round"/><path d="M50 31c-1-7 2-12 7-14" ${STEM}/>`,
};

registerCard("shiny", {
  build(box, s, card, api) {
    const art =
      card.kind === "shiny" &&
      typeof card.data === "object" &&
      "kind" in card.data &&
      typeof card.data.kind === "string"
        ? own(SHINY_ART, card.data.kind) || SHINY_ART.sphere
        : SHINY_ART.sphere;
    box.classList.add("shiny-card");
    box.append(
      el("div.shiny-art", {
        html: `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="glow">${art}</g><path class="tw" d="M82 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff3c4"/><path class="tw b" d="M16 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff3c4"/></svg>`,
      }),
    );
    genericCard(box, s, card, api);
  },
});
