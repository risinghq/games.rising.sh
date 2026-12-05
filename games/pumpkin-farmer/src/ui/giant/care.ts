// The Care tab ([C] restructured: plan §3.12, rulings R0, R12). Phone first (390x844, a 46vh sheet): the tape is a sticky
// bar at the top from the Vine Crawl; then her status; then only the controls she has unlocked, newest at the top. The
// control a Next-up goal teaches pulses and scrolls in (sheets.js). Soak shows only when she is parched.
import { el, icon } from "../dom.js";
import { LINES } from "../../sim/story.js";
import { alive, hasFruit, target } from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { GT, UI, set, nameOf, plot, refresh } from "./state.js";
import { seg, tabParts } from "./kit.js";
import type { Add } from "./kit.js";
import { stageLine } from "./words.js";
import { CONTROLS, controlOrder } from "./controls.js";
import { tapeBar } from "./tape.js";
import { tinRitual } from "./tin.js";

export function careTab(s: State, api: Api) {
  const { list, add } = tabParts();
  const p0 = plot(s);
  if (s.unlocks.measure && hasFruit(p0)) tapeBar(api, add);
  statusPanel(add);
  warnings(api, add);
  if (s.giant.plot2) {
    const sw = seg(
      [
        ["1", "Plot 1", s.giant.name || ""],
        ["2", "Plot 2", s.giant.plot2.name || ""],
      ],
      (id: string) => {
        UI.plot = +id;
        api.sound("tick");
        refresh(api);
      },
    );
    add(sw.el, () => sw.sync(String(UI.plot)));
  }
  if (p0.stage === "tin") {
    tinRitual(s, api, add);
    return list;
  }
  if (p0.transplantDay == null) return list;
  for (const k of controlOrder(s)) {
    const c = own(CONTROLS, k);
    if (c?.on(s)) c.build(s, api, add);
  }
  rotateAndTreat(api, add);
  return list;
}

/** What she is doing, her water (the tick is Normal's mark). */
function statusPanel(add: Add) {
  const big = el("div.big"),
    sub = el("div.sub"),
    fillEl = el("i.fill"),
    tick = el("i.tick", {}, el("span", { text: "Normal" })),
    mtxt = el("span.mtxt");
  const meter = el(
    "div.giant-meter",
    { "aria-label": "Her water" },
    el("div.bar", {}, fillEl, tick),
    mtxt,
  );
  add(
    el(
      "div.giant-status",
      {},
      el("div.glyph", { html: icon("giant") }),
      el("div.grow", {}, big, sub, meter),
    ),
    (s: State) => {
      const p = plot(s),
        [a, b] = stageLine(s, p);
      set(big, a);
      set(sub, b);
      const on = p.transplantDay != null && p.split !== "blowout";
      meter.hidden = !on;
      if (on) {
        fillEl.style.width = `${Math.round(p.m * 100)}%`;
        tick.style.left = `${Math.round(target("normal") * 100)}%`;
        fillEl.className = `fill ${p.m < 0.25 ? "bad" : p.m < 0.45 ? "warn" : p.m > 0.85 ? "wet" : "good"}`;
        set(mtxt, `Water ${Math.round(p.m * 100)}%`);
      }
    },
  );
}

/** Warnings, and Soak only when she is parched (never "safe": a sudden drink can split a big girl). */
function warnings(api: Api, add: Add) {
  const bannerText = el("span"),
    soak = el(
      "button.btn.giant-soak",
      { onclick: () => api.dispatch({ type: "giant/soak" }) },
      el("span", { html: icon("drop") }),
      el(
        "span",
        {},
        el("b", { text: "Soak" }),
        el("small", { text: CL.soak.sub.replace(/^Soak · /, "") }),
      ),
    );
  const banner = el("div.giant-banner", {}, bannerText, soak);
  add(banner, (s: State) => {
    const p = plot(s),
      parched = alive(p) && p.m < GT.soakShowBelow;
    const msg = p.softSpot
      ? ["warn", LINES.giant.softSpot.replace("{name}", nameOf(p))]
      : p.creaking
        ? [
            "warn",
            `${nameOf(p)} is creaking: that glowing line. Ease off (Ease water, sail up), or ride it out.`,
          ]
        : p.swing > 0
          ? [
              "warn",
              `She drank too fast: split risk is up for ${p.swing} more day${p.swing > 1 ? "s" : ""}.`,
            ]
          : parched
            ? [
                "bad",
                `${nameOf(p)} is parched. The morning water will catch up, or soak her now.`,
              ]
            : p.split === "crack"
              ? [
                  "",
                  p.treated
                    ? "The stitched line: her crack, treated. The inspection will tell."
                    : `That zigzag is a surface crack. It can hide a cavity: treat it ($${GT.treat.cost}) before the inspection?`,
                ]
              : null;
    banner.hidden = !msg;
    soak.hidden = !parched || p.creaking || p.swing > 0;
    if (msg) {
      banner.className = `giant-banner ${msg[0]}`;
      set(bannerText, msg[1]);
    }
  });
}

/** Rotate (year 2) and treat. */
function rotateAndTreat(api: Api, add: Add) {
  const rot = el(
    "button.btn.giant-rotate",
    {
      data: { control: "rotate" },
      onclick: () => {
        const st = api.s();
        if (st) api.dispatch({ type: "giant/rotate", plot: plot(st).plot });
      },
    },
    el("span", { html: icon("next") }),
    el("span", { text: "Rotate her a quarter" }),
  );
  const treat = el(
    "button.btn.giant-treat",
    {
      onclick: () => {
        const st = api.s();
        if (st) api.dispatch({ type: "giant/treat", plot: plot(st).plot });
      },
    },
    el("span", { html: icon("check") }),
    el("span"),
  );
  add(el("div.section.giant-extra", {}, rot, treat), (s: State) => {
    const p = plot(s),
      t = hasFruit(p) ? s.clock.day - p.setDay : -1;
    rot.hidden = !(
      s.unlocks.rotate &&
      s.clock.year >= GT.rotateFromYear &&
      alive(p) &&
      !p.rotated &&
      t >= GT.rotateWindow[0] &&
      t <= GT.rotateWindow[1]
    );
    treat.hidden = !(p.softSpot || (p.split === "crack" && !p.treated));
    set(
      treat.lastChild,
      p.softSpot
        ? "Treat the soft spot"
        : `Treat the crack · $${GT.treat.cost}`,
    );
  });
}
