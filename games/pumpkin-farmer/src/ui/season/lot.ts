// The Lot sheet: Route 46's queue and the levers that thin it (the beach lot, Gran, a call to Hal).
import { registerSheet } from "../registry.js";
import { el } from "../dom.js";
import { T } from "../../sim/tuning.js";
import { roadMeter } from "../../sim/season.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { S, afterInset, refusal } from "./ctx.js";

let lotSig: string | null = null;
registerSheet("lot", {
  eyebrow: (s: State) =>
    `${s.season.road.q} waiting on Route 46 · ${s.season.road.turned} turned around`,
  title: () => "Route 46",
  build(body, s, arg, api: Api) {
    lotSig = null;
    body.classList.add("season-sheet");
    this.update?.(body, s, arg, api);
    afterInset(() => api.R?.cam?.frame?.("lot"));
  },
  update(body, s: State, _arg, api: Api) {
    const se = s.season,
      P2 = se.parking,
      pend = (id: string | null) =>
        se.farmer.tasks.some((t) => t.k === "lever" && t.id === id);
    const sig = `${se.road.q}|${se.road.turned}|${P2.used}|${P2.cap}|${P2.beachOpen}|${se.gran.direct}|${se.halUntil > s.clock.minute}|${pend("beach")}|${pend("gran")}|${se.farmer.at}`;
    if (sig === lotSig) return;
    lotSig = sig;
    body.innerHTML = "";
    const m = roadMeter(s),
      lvl =
        se.road.q >= S.road.red
          ? "bad"
          : se.road.q >= S.road.amber
            ? "warn"
            : "good";
    body.append(
      el(
        "div.season-meter",
        { class: lvl },
        el(
          "div.bar",
          {},
          el("i", { style: { width: `${Math.round(m * 100)}%` } }),
        ),
        el(
          "div.lbl",
          {},
          el("b", {
            text: `${se.road.q} car${se.road.q === 1 ? "" : "s"} waiting`,
          }),
          el("span", { text: `Parking ${P2.used}/${P2.cap}` }),
        ),
      ),
    );
    const lever = (
      id: string,
      title: string,
      desc: string,
      on: boolean,
      btn: string,
      sub: string,
      cls?: string | undefined,
    ) =>
      el(
        "div.row-item",
        {},
        el(
          "div.grow",
          {},
          el("div.title", { text: title }),
          el("div.desc", { text: desc }),
        ),
        el(
          "button.btn.small",
          {
            class: cls || null,
            "data-target": `lever:${id}`,
            disabled: pend(id),
            onclick: () => lever2(api, id, !on),
          },
          el("span", { text: pend(id) ? "On the way…" : btn }),
          sub ? el("span.sub", { text: sub }) : null,
        ),
      );
    body.append(
      el(
        "div.section",
        {},
        lever(
          "beach",
          "Beach overflow lot",
          `+${T.season.parking.beach} spaces. Sand in the hubcaps (−3); pelicans love it.`,
          P2.beachOpen,
          P2.beachOpen ? "Close it" : "Open it",
          "You walk there",
          P2.beachOpen ? "" : "primary",
        ),
        lever(
          "gran",
          "Gran directs traffic",
          "+3 spaces and calmer drivers, but Gran stops ringing up.",
          se.gran.direct,
          se.gran.direct ? "Call her back" : "Send Gran",
          "You walk there",
        ),
        el(
          "div.row-item",
          {},
          el(
            "div.grow",
            {},
            el("div.title", { text: "Tell Hal we're full" }),
            el("div.desc", {
              text: "Half as many arrivals for an hour. No hard feelings.",
            }),
          ),
          el(
            "button.btn.small",
            {
              disabled: se.halUntil > s.clock.minute,
              onclick: () => lever2(api, "hal"),
            },
            el("span", {
              text: se.halUntil > s.clock.minute ? "On air" : "Call KQSC",
            }),
            el("span.sub", { text: "A phone call" }),
          ),
        ),
      ),
    );
    const notes: string[] = [];
    if (se.shuttleOn)
      notes.push(
        "The shuttle from town runs today (a quarter of arrivals skip the lot).",
      );
    if (s.hires?.howie === s.clock.year)
      notes.push("Howie is waving cars in: +4 spaces, patient drivers.");
    if (notes.length)
      body.append(
        el("div.section", {}, el("div.muted", { text: notes.join(" ") })),
      );
  },
});
function lever2(api: Api, id: string, on?: boolean | undefined) {
  const r = api.dispatch({ type: "season/lever", id, on, quiet: true });
  if (!r.ok) {
    api.toast(refusal(r), "bad");
    return;
  }
  api.haptic(12);
  api.sound(id === "hal" ? "alert" : "pop");
}
