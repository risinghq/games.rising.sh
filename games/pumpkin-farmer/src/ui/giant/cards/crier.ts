// The September Crier: the rivals' estimates, then tell him yours or keep it secret.
import { el, fmt } from "../../dom.js";
import { registerCard } from "../../registry.js";
import type { CardOf } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { head, choiceBtn, answer } from "./shared.js";

registerCard("crier", {
  build(box, s, card: CardOf<"crier">, api: Api) {
    const d = card.data;
    head(box, s, api, d);
    box.append(el("p", { text: d.text }));
    const list = el(
      "div.giant-boasts",
      {},
      el("div.eyebrow", { text: "Rivals' estimates" }),
      d.boasts.map((b) =>
        el(
          "div.ledger-row",
          {},
          el("span", { text: b.name }),
          el("span.v", { text: b.est ? `${fmt.int(b.est)} lb` : "won't say" }),
        ),
      ),
    );
    box.append(list, el("div.giant-judges", { text: d.judges }));
    box.append(
      el(
        "div.choices",
        {},
        d.choices.map((ch) => choiceBtn(ch, () => answer(api, card, ch.id))),
      ),
    );
  },
});
