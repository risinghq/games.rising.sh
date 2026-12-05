// The cull card: pick which fruit stays, then name her.
import { el, icon } from "../../dom.js";
import { registerCard } from "../../registry.js";
import { LINES } from "../../../sim/story.js";
import type { CardOf } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { GT } from "../state.js";
import { inputEl } from "../kit.js";
import { head, answer } from "./shared.js";

const fruitIcon = (id: string) =>
  `<svg viewBox="0 0 64 34" class="giant-cullic" aria-hidden="true"><path d="M2 26 C 18 20, 40 30, 62 22" stroke="#6f7f4a" stroke-width="3" fill="none"/>${[
    "safe",
    "stump",
    "round",
    "twins",
  ]
    .map((k, i) =>
      k === "twins"
        ? ""
        : `<ellipse cx="${12 + i * 20}" cy="${i === 1 ? 18 : 16}" rx="${k === "round" ? 7 : 8}" ry="${k === "round" ? 7 : 6}" fill="${k === id ? "#d9782d" : "#9fb07f"}"/>`,
    )
    .join(
      "",
    )}${id === "twins" ? '<ellipse cx="26" cy="16" rx="8" ry="6" fill="#d9782d"/><ellipse cx="38" cy="16" rx="8" ry="6" fill="#d9782d"/>' : ""}</svg>`;

registerCard("cull", {
  build(box, s, card: CardOf<"cull">, api: Api) {
    const d = card.data;
    let pick: string | null = null,
      names = d.names,
      ni = 0;
    head(box, s, api, d);
    if (d.text) box.append(el("p", { text: d.text }));
    const step = el("div");
    box.append(step);
    const showFruit = () => {
      step.innerHTML = "";
      step.append(
        el(
          "div.choices",
          {},
          d.choices.map((ch) =>
            el(
              "button.choice.giant-cull",
              {
                onclick: () => {
                  pick = ch.id;
                  api.sound("pop");
                  showName();
                },
              },
              el("div", { html: fruitIcon(ch.id) }),
              el(
                "div",
                {},
                el("b", { text: ch.label }),
                el("span", { text: ch.sub }),
              ),
            ),
          ),
        ),
      );
    };
    const showName = () => {
      step.innerHTML = "";
      const input = inputEl("input.field", {
        maxlength: d.nameMax,
        placeholder: "Her name",
        "aria-label": "Her name",
        autocomplete: "off",
        value: names[0],
      });
      const chips = el("div.giant-names");
      const paintNames = () => {
        chips.innerHTML = "";
        for (let k = 0; k < GT.nameChoices; k++) {
          const n = names[(ni + k) % names.length];
          chips.append(
            el("button.chip.giant-name", {
              class: input.value === n ? "on" : null,
              text: n,
              onclick: () => {
                input.value = n ?? "";
                paintNames();
                api.sound("tick");
              },
            }),
          );
        }
        chips.append(
          el("button.chip.giant-name.reroll", {
            html: `${icon("dice", "s")}${LINES.giantCards.reroll}`,
            onclick: () => {
              ni = (ni + GT.nameChoices) % names.length;
              input.value = names[ni] ?? "";
              paintNames();
              api.sound("pop");
            },
          }),
        );
      };
      input.addEventListener("input", paintNames);
      paintNames();
      const done = () =>
        answer(api, card, pick, {
          name: input.value.trim().slice(0, d.nameMax) || names[ni],
        });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") done();
      });
      step.append(
        el("p", {
          text: "Every giant needs a name for the sign, the scale and the Crier.",
        }),
        input,
        chips,
        el(
          "div.choices",
          {},
          el(
            "button.choice.primary",
            { onclick: done },
            el("b", { text: LINES.giantCards.nameIt }),
          ),
          el(
            "button.choice",
            { onclick: showFruit },
            el("b", { text: "Back to the vine" }),
          ),
        ),
      );
    };
    showFruit();
  },
});
