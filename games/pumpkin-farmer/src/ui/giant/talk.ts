// Talk: press and hold her, pick a phrase.
import { el, need } from "../dom.js";
import { LINES } from "../../sim/story.js";
import { registerEvent } from "../registry.js";
import type { Api } from "../types.js";
import { nameOf } from "./state.js";

let talkEl: HTMLElement | null = null;
export function talkClose() {
  talkEl?.remove();
  talkEl = null;
}
// it is not a sheet or a card, so nothing else puts it away: a tap anywhere else (a station, the menu, Stroll, the
// map), Esc or a change of phase does, so it never floats over the joystick or comes back with the next game
addEventListener(
  "pointerdown",
  (e) => {
    if (
      talkEl &&
      !(e.target instanceof Element && e.target.closest(".giant-talk"))
    )
      talkClose();
  },
  { capture: true, passive: true },
);
addEventListener("keydown", (e) => {
  if (talkEl && e.key === "Escape") talkClose();
});
registerEvent("phase", () => talkClose());

let viewHooked = false;
export function talkPicker(api: Api) {
  talkClose();
  if (!viewHooked) {
    viewHooked = true;
    api.R?.onView?.(() => talkClose());
  } // F (Stroll) on a keyboard
  api.haptic(12);
  if (api.currentSheet()) api.closeSheet(); // talk to HER: the sheet steps aside so you can see her
  const phrases = LINES.rituals.talk;
  talkEl = el(
    "div.giant-talk.card",
    { role: "dialog", "aria-label": "Talk to her" },
    el("div.eyebrow", {
      text: `Say something to ${nameOf(api.s()?.giant ?? null)}`,
    }),
    ...phrases.map((t, i) =>
      el(
        "button.choice",
        {
          onclick: () => {
            api.dispatch({ type: "giant/talk", phrase: i });
            talkClose();
          },
        },
        el("b", { text: `“${t}”` }),
      ),
    ),
    el("button.btn.ghost.block", { text: "Never mind", onclick: talkClose }),
  );
  need("#game-ui").append(talkEl);
}
