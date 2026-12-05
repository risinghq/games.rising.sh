// The Hives sheet: honey ready, and the bee bonus each row earned.
import { el, icon } from "../dom.js";
import { registerSheet } from "../registry.js";
import type { State } from "../../sim/types.js";
import type { PatchRow } from "../../sim/state.js";
import type { Api } from "../types.js";
import { TP, planted, dot } from "./shared.js";
import { collectHoney } from "./acts.js";
import { afterInset } from "./juice.js";

registerSheet("hives", {
  eyebrow: () => "They look after themselves",
  title: (s: State) => `Hives · ${s.patch.hives}`,
  build(body, s, arg, api: Api) {
    this._sig = null;
    body.classList.add("hivesheet");
    this.update?.(body, s, arg, api);
    afterInset(() => api.R?.cam?.frame?.("hives"));
  },
  update(body, s: State, _arg, api: Api) {
    const sig = `${s.clock.day}|${Math.floor(s.patch.honeyReady)}|${s.patch.honeyJars}|${s.patch.hives}|${s.weather.f}`;
    if (sig === this._sig) return;
    this._sig = sig;
    body.innerHTML = "";
    const ready = Math.floor(s.patch.honeyReady),
      out = s.weather.f < TP.bees.f;
    body.append(
      el(
        "div.today",
        {},
        el("div.glyph", { html: icon("hives") }),
        el(
          "div",
          {},
          el("div.big", {
            html: `${ready} <small>jar${ready === 1 ? "" : "s"} ready</small>`,
          }),
          el("div.muted", {
            text: out
              ? `Bees are out: Marlene's at ${Math.round(s.weather.f * 100)}%.`
              : `Bees are home: too foggy (${Math.round(s.weather.f * 100)}%). They fly under 60%.`,
          }),
        ),
      ),
    );
    body.append(
      el(
        "div.acts",
        {},
        el(
          "button.btn.primary.block",
          { disabled: ready < 1, onclick: () => collectHoney(api) },
          el("span", { html: `${icon("hives", "s")}Collect honey` }),
          el("span.sub", {
            text: `${s.patch.honeyJars} on the stand shelf, $${TP.hives.honeyPrice} each in October`,
          }),
        ),
      ),
    );
    body.append(beeBonus(s));
  },
});

function beeBonus(s: State) {
  const rows = s.patch.rows
    .map((row, r): [PatchRow, number] => [row, r])
    .filter(([row]) => planted(row) && (row.beeDays || row.set));
  return el(
    "div.section",
    {},
    el("div.eyebrow", { text: "Bee bonus by row" }),
    rows.length
      ? rows.map(([row, r]) => {
          const frac = row.sprayed
            ? 0
            : row.set
              ? row.beeFrac
              : row.beeDays
                ? row.beeGood / row.beeDays
                : 0;
          return el(
            "div.row-item",
            {},
            dot(row.variety),
            el(
              "div.grow",
              {},
              el("div.title", {
                text: `Row ${r + 1} · +${Math.round(TP.bees.perHive * s.patch.hives * frac * 100)}% fruit`,
              }),
              el("div.desc", {
                text: row.sprayed
                  ? "Sprayed: the bees stay away"
                  : row.set
                    ? `Bees came on ${Math.round(frac * 100)}% of its flowering days`
                    : `Flowering now: ${row.beeGood} good bee days of ${row.beeDays}`,
              }),
            ),
          );
        })
      : el("div.empty-note", {
          html: `${icon("sun")}<span>Rows flower about six weeks after planting. Bees work them on days under 60% fog.</span>`,
        }),
  );
}
