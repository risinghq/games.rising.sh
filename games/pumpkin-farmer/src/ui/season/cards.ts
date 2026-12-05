// The cards the season slice owns: the morning price board, the evening close, and two that use the generic layout.
import { registerCard } from "../registry.js";
import { el, icon } from "../dom.js";
import { genericCard } from "../cards.js";
import { portraitEl } from "../dialog.js";
import { weekendIndex } from "../../sim/calendar.js";
import { chip } from "../../sim/weather.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { L, NAMES, dot, money, statBox, stars } from "./ctx.js";

registerCard("morning", {
  build(box, s: State, card, api: Api) {
    if (card.kind !== "morning") return;
    const d = card.data,
      c = chip(s),
      se = s.season,
      wi = weekendIndex(s.clock.day);
    box.classList.add("season-card");
    box.append(
      el(
        "div.head",
        {},
        portraitEl(api, "hal", s),
        el(
          "div",
          {},
          el("div.eyebrow", {
            text: `KQSC 46.0 · ${c.heat ? "Heat over the hill" : `Marlene ${c.word.toLowerCase()} · ${c.pct}%`}`,
          }),
          el("h2", { text: d.title }),
        ),
      ),
    );
    box.append(
      el("p", {
        text: d.first
          ? L.y2morning
          : `Hal reckons about ${d.expect} families today.`,
      }),
    );
    const tiers = el("div.seg.season-tiers", {
      role: "group",
      "aria-label": "Prices",
    });
    const sh = el("button.toggle", {
      role: "switch",
      "aria-label": L.morning.shuttle[0] ?? "",
      onclick: () => {
        api.dispatch({
          type: "season/plan",
          shuttle: !api.s()?.season.shuttlePlan,
          quiet: true,
        });
        paint();
      },
    });
    const rd = el("button.toggle", {
      role: "switch",
      "aria-label": L.morning.radio[0] ?? "",
      disabled: se.radioW === wi,
      onclick: () => {
        api.dispatch({
          type: "season/plan",
          radio: !api.s()?.season.radioPlan,
          quiet: true,
        });
        paint();
      },
    });
    const paint = () => {
      const t = api.s()?.season;
      tiers
        .querySelectorAll("button")
        .forEach((b) => b.classList.toggle("on", b.dataset.id === t?.tier));
      sh.classList.toggle("on", !!t?.shuttlePlan);
      rd.classList.toggle("on", !!t?.radioPlan || t?.radioW === wi);
    };
    for (const id of ["bargain", "fair", "premium"]) {
      const [lab = "", sub = ""] = own(L.morning.tiers, id) ?? [];
      tiers.append(
        el(
          "button",
          {
            data: { id },
            onclick: () => {
              api.dispatch({ type: "season/plan", tier: id, quiet: true });
              api.sound("tick");
              paint();
            },
          },
          el("b", { text: lab }),
          el("small", { text: sub }),
        ),
      );
    }
    box.append(
      el("div.section", {}, el("div.eyebrow", { text: "Price board" }), tiers),
      el(
        "div.row-item",
        {},
        el(
          "div.grow",
          {},
          el("div.title", { text: L.morning.shuttle[0] ?? "" }),
          el("div.desc", { text: L.morning.shuttle[1] ?? "" }),
        ),
        sh,
      ),
      el(
        "div.row-item",
        {},
        el(
          "div.grow",
          {},
          el("div.title", { text: L.morning.radio[0] ?? "" }),
          el("div.desc", {
            text:
              se.radioW === wi ? L.morning.radioOn : (L.morning.radio[1] ?? ""),
          }),
        ),
        rd,
      ),
      el(
        "div.choices",
        {},
        el(
          "button.choice.primary",
          {
            onclick: () => {
              api.dispatch({
                type: "card/answer",
                id: card.id,
                choice: "open",
              });
              api.sound("ching", { pitch: 0.9 });
            },
          },
          el("b", { text: L.morning.open }),
          el("span", { text: `Cash ${money(s.cash)}` }),
        ),
      ),
    );
    paint();
  },
});

// ------------------------------------------------------------ evening card: closing time
registerCard("evening", {
  build(box, s, card, api: Api) {
    if (card.kind !== "evening") return;
    const d = card.data;
    box.classList.add("season-card", "season-evening");
    box.append(
      el(
        "div.head",
        {},
        portraitEl(api, "gran", s),
        el(
          "div",
          {},
          el("div.eyebrow", { text: "Closing time" }),
          el("h2", { text: d.title.split(" · ")[0] }),
        ),
      ),
    );
    box.append(
      el(
        "div.season-stats",
        {},
        statBox(d.served, "served"),
        statBox(d.turned, "turned away", d.turned ? "warn" : ""),
        statBox(d.walkoffs, "gave up", d.walkoffs ? "bad" : ""),
        statBox(money(d.rev), "taken", "good"),
      ),
    );
    const byV = Object.entries(d.byV || {}).sort((a, b) => b[1] - a[1]);
    if (byV.length)
      box.append(
        el(
          "div.season-chips",
          {},
          ...byV.map(([v, a]) =>
            el("span.chip", {}, dot(v), `${own(NAMES, v) ?? v} ${money(a)}`),
          ),
          d.tips ? el("span.chip", { text: `Tips ${money(d.tips)}` }) : null,
        ),
      );
    if (d.stars != null)
      box.append(
        el("div.season-line", {
          html: `<span class="stars">${stars(d.stars)}</span><span>${d.stars.toFixed(1)} today · reputation <b>${d.R.toFixed(1)}</b>${d.byYou ? ` · you rang up ${d.byYou}${d.maxRush >= 2 ? `, best Rush ×${d.maxRush}` : ""}` : ""}</span>`,
        }),
      );
    if (d.best)
      box.append(
        el(
          "div.season-best",
          {},
          el("div.eyebrow", { text: L.evening.best }),
          el("div", { text: d.best }),
        ),
      );
    const st = d.stock;
    // what's left, in words (it read like a debug line)
    const left = [
      `${st.prime} ripe in the field`,
      st.soft ? `${st.soft} gone soft` : null,
      st.green ? `${st.green} still green` : null,
      st.barn ? `${st.barn} in the barn` : "the barn is empty",
    ];
    box.append(
      el("div.season-line.muted", {
        text: `${d.weighoff ? "Left at the end" : "Left for tomorrow"}: ${left.filter(Boolean).join(", ")}.`,
      }),
    );
    if (d.weighoff)
      box.append(
        el("div.season-line", {
          html: `${icon("scale", "s")}<span><b>${L.evening.weighoff}</b></span>`,
        }),
      );
    else if (d.tomorrow) {
      const t = d.tomorrow,
        w = t.heat
          ? "Heat over the hill"
          : t.rain
            ? "Rain"
            : t.f < 0.25
              ? "Marlene's out"
              : t.f < 0.5
                ? "Patchy"
                : t.f < 0.75
                  ? "Marlene's in"
                  : "Marlene's sulking";
      box.append(
        el("div.season-line", {
          html: `${icon("fog", "s")}<span>${L.evening.tomorrow}: <b>${w}</b>, ${Math.round(t.f * 100)}% fog</span>`,
        }),
      );
    }
    box.append(
      el(
        "div.choices",
        {},
        el(
          "button.choice.primary",
          {
            onclick: () => {
              api.dispatch({ type: "card/answer", id: card.id, choice: "ok" });
              api.sound("done");
            },
          },
          el("b", { text: L.evening.ok }),
        ),
      ),
    );
  },
});
registerCard("panic", {
  build(box, s, card, api: Api) {
    box.classList.add("season-card");
    genericCard(box, s, card, api);
  },
});
registerCard("decorator", {
  build(box, s, card, api: Api) {
    box.classList.add("season-card");
    genericCard(box, s, card, api);
  },
});
