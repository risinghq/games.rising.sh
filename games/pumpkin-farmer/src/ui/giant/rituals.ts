// The Rituals tab: Talk, the radio and the luck (the hat, the moon, never saying the estimate).
import { el, icon } from "../dom.js";
import { hasFruit, moonInfo, ritualsKept, RADIO } from "../../sim/giant.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { GT, RADIO_NAMES, set } from "./state.js";
import { seg, row, toggle, tabParts } from "./kit.js";
import type { SegItem } from "./kit.js";
import { talkPicker } from "./talk.js";

export function ritualsTab(s: State, api: Api) {
  const { list, add } = tabParts();
  if (!s.unlocks.rituals) {
    add(
      el("div.empty-note", {
        html: `${icon("moon")}<span>Old Moss has opinions about these. He'll share them in September.</span>`,
      }),
    );
    return list;
  }
  const talkInfo = el("div.desc");
  const talk = el(
    "button.btn.primary.giant-talkbtn",
    { data: { control: "talk" }, onclick: () => talkPicker(api) },
    el("span", { html: icon("help") }),
    el("span", { text: "Talk to her" }),
  );
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("sparkle", "s")}Talk to her` }),
      row("Press and hold her, or tap here", talkInfo, talk),
    ),
    (s: State) => {
      const g = s.giant,
        w = hasFruit(g) ? Math.floor((s.clock.day - g.setDay) / 7) : 0;
      set(talkInfo, `${g.talks[w] || 0} this week · ${g.talkCount} this year`);
    },
  );
  const radio = seg(
    [["off", "Off"], ...RADIO.map((r): SegItem => [r, own(RADIO_NAMES, r)])],
    (id: string) =>
      api.dispatch({ type: "giant/radio", station: id === "off" ? null : id }),
  );
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("radio", "s")}KQSC for her` }),
      radio.el,
    ),
    (s: State) => radio.sync(s.giant.radio || "off"),
  );
  const hat = toggle(
    s.giant.hat,
    () => api.dispatch({ type: "giant/hat", on: !api.s()?.giant.hat }),
    "Grandpa's lucky hat",
  );
  const moon = el("div.desc"),
    secret = el("div.desc"),
    hatDesc = el("div.desc");
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("moon", "s")}Luck` }),
      row("Grandpa's lucky hat", hatDesc, hat),
      row("The moon", moon, null),
      row("Never say the estimate", secret, null),
      el("div.giant-foot", {
        text: "Old Moss swears one of these works. Nobody agrees which.",
      }),
    ),
    (s: State) => {
      const g = s.giant,
        kept = ritualsKept(s, g);
      hat.classList.toggle("on", !!g.hat);
      set(
        hatDesc,
        hasFruit(g)
          ? g.hat
            ? "Worn at pollination. Kept."
            : "Off at pollination. Next year."
          : "Wear it on the dawn she sets.",
      );
      const m = moonInfo(s);
      set(
        moon,
        hasFruit(g)
          ? `She set ${(g.moon ?? 0) < 0.6 ? "under a full moon" : `${Math.round(g.moon ?? 0)} days from full`}.${kept.moon ? " Kept." : ""}`
          : m.full
            ? "Full moon tonight."
            : `Full moon in about ${Math.round(((0.5 - m.phase + 1) % 1) * GT.rituals.moonCycle)} days.`,
      );
      set(
        secret,
        g.crier
          ? g.crier.told
            ? "You told the Crier. The whole Cove knows."
            : "Kept secret. Edna is intrigued."
          : "Edna asks on September 1.",
      );
    },
  );
  return list;
}
