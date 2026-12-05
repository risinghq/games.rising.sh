// [C] The dawn (plan §3.12, rulings R5): the card shows how many bees are out, drawn as bees, so one lonely bee in fog shows
// the stakes; the moon is Old Moss's aside; the lucky hat lives on the Rituals tab now. Year 1 shows no odds.
import { el, icon } from "../../dom.js";
import { registerCard } from "../../registry.js";
import { portraitEl } from "../../dialog.js";
import type { CardOf } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { head, choiceBtn, answer } from "./shared.js";

const BEE =
  '<svg viewBox="0 0 24 18" class="giant-bee" aria-hidden="true"><ellipse cx="9" cy="5" rx="4" ry="3.2" fill="#fff" opacity=".85"/>' +
  '<ellipse cx="14" cy="4.5" rx="3.6" ry="3" fill="#fff" opacity=".75"/><ellipse cx="12" cy="11" rx="7" ry="5" fill="#f2c14e"/>' +
  '<path d="M9 6.5v9M12.5 6v10M16 7v8" stroke="#3a2f22" stroke-width="2"/><circle cx="18.5" cy="10" r="2.2" fill="#3a2f22"/></svg>';

registerCard("pollinate", {
  build(box, s, card: CardOf<"pollinate">, api: Api) {
    const d = card.data;
    head(box, s, api, d);
    box.append(el("p", { text: d.text }));
    const bees = d.bees ?? 0;
    box.append(
      el(
        "div.giant-bees",
        {
          class: bees <= 1 ? "lonely" : null,
          "aria-label": `${bees} bee${bees === 1 ? "" : "s"} out`,
        },
        el("div.swarm", { html: BEE.repeat(Math.max(0, bees)) }),
        el(
          "div.cnt",
          {},
          el("b", { text: String(bees) }),
          el("span", { text: bees === 1 ? "bee out" : "bees out" }),
        ),
        el("span.chip", {
          html: `${icon(d.foggy ? "fog" : "sun", "s")}${Math.round(d.fog * 100)}% fog`,
        }),
      ),
    );
    if (d.aside)
      box.append(
        el(
          "div.giant-aside",
          {},
          portraitEl(api, "moss", s, "small"),
          el("span", { text: d.aside }),
        ),
      );
    box.append(
      el(
        "div.choices",
        {},
        d.choices.map((ch) =>
          choiceBtn(
            ch,
            () => answer(api, card, ch.id),
            ch.id === "wait" ? "giant-wait" : null,
          ),
        ),
      ),
    );
  },
});
