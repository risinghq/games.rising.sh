// [C] Moving Day (plan §3.11): three mornings, each with Hal's forecast in words ("give or take", never ±) and what it
// likely means for her. This morning's fog is known; the next two are Hal's guess.
import { el, icon } from "../../dom.js";
import { registerCard } from "../../registry.js";
import type { CardOf } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { head, answer } from "./shared.js";

registerCard("moving", {
  build(box, s, card: CardOf<"moving">, api: Api) {
    const d = card.data;
    head(box, s, api, d);
    box.append(el("p", { text: d.text }));
    box.append(
      el(
        "div.choices.giant-moving",
        {},
        d.choices.map((ch, k) => {
          const f = d.fc?.[k] ?? 0.5;
          return el(
            "button.choice",
            { onclick: () => answer(api, card, ch.id) },
            el(
              "div.mv",
              {},
              el("span.mvic", {
                class: f < 0.5 ? "clear" : f < 0.75 ? "patchy" : "fog",
                html: icon(f < 0.5 ? "sun" : f < 0.75 ? "partsun" : "fog"),
              }),
              el(
                "div",
                {},
                el("b", { text: ch.label }),
                ch.sub ? el("span", { text: ch.sub }) : null,
              ),
            ),
          );
        }),
      ),
    );
  },
});
