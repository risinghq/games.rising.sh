// The Barn sheet: what is stored, the ripe rows to cut, and restocking.
import { el, icon } from "../dom.js";
import { registerSheet } from "../registry.js";
import { T } from "../../sim/tuning.js";
import { own } from "../../sim/util.js";
import * as P from "../../sim/patch.js";
import type { State } from "../../sim/types.js";
import type { PatchRow } from "../../sim/state.js";
import type { Api } from "../types.js";
import {
  VT,
  TP,
  SEP1,
  nameOf,
  dot,
  money,
  meter,
  saleWord,
  weekendNow,
} from "./shared.js";
import { storeAct, doAct } from "./acts.js";
import { afterInset } from "./juice.js";

registerSheet("barn", {
  eyebrow: () => "Cut fruit keeps about 3x longer here",
  title: (s) =>
    `Barn · ${P.barnStock(s, null, { soft: true })}/${P.barnCap(s)}`,
  build(body, s, arg, api: Api) {
    this._sig = null;
    body.classList.add("barnsheet");
    this.update?.(body, s, arg, api);
    afterInset(() => api.R?.cam?.frame?.("barn"));
  },
  update(body, s: State, _arg, api: Api) {
    const sig = `${s.clock.day}|${JSON.stringify(s.patch.barnLots)}|${s.patch.rows.map((r) => r.stock.prime).join(",")}|${s.cash >= 200}|${s.story.goal?.id}`;
    if (sig === this._sig) return;
    this._sig = sig;
    body.innerHTML = "";
    const cap = P.barnCap(s),
      total = P.barnStock(s, null, { soft: true });
    body.append(
      el(
        "div.section",
        {},
        el(
          "div.meters",
          {},
          el("span.ml", { text: "Space" }),
          meter(total / cap, total >= cap ? "bad" : ""),
          el("span.mv", { text: `${total}/${cap}` }),
        ),
      ),
    );
    // In October the barn is for restocking: the button sits above the fold (and pulses for Gran's W2 lesson) instead of
    // under the list of rows to cut, where a phone-height sheet hides it.
    const restock = restockButton(s, api);
    if (restock && s.clock.phase === "october") body.append(restock);
    body.append(storedLots(s));
    const cuts = rowsToCut(s, api);
    if (cuts) body.append(cuts);
    if (restock && s.clock.phase !== "october") body.append(restock);
    if (s.clock.year >= TP.trucked.menuFromYear && s.clock.day >= SEP1)
      body.append(parkingLotOffer(api));
  },
});

function restockButton(s: State, api: Api) {
  if (!P.barnStock(s) || s.clock.day < SEP1) return null;
  return el(
    "div.acts",
    {},
    el(
      "button.btn.primary.block",
      {
        class: s.story.goal?.id === "restock" ? "pulse" : null,
        data: { control: "restock" },
        onclick: () => storeAct(api, null, "restock"),
      },
      el("span", { html: `${icon("pumpkin", "s")}Restock the emptiest row` }),
      el("span.sub", { text: `${TP.barn.restockN} from the barn` }),
    ),
  );
}

function storedLots(s: State) {
  const lots = s.patch.barnLots.slice().sort((a, b) => b.age - a.age);
  return el(
    "div.section",
    {},
    el("div.eyebrow", { text: "In the barn" }),
    lots.length
      ? lots.map((l) => {
          const left =
            l.st === "prime"
              ? Math.max(
                  0,
                  Math.round(
                    ((own(VT, l.v)?.prime ?? 0) - l.age) / TP.aging.barn,
                  ),
                )
              : 0;
          return el(
            "div.row-item",
            {},
            dot(l.v),
            el(
              "div.grow",
              {},
              el("div.title", {
                text: `${l.n} ${nameOf(l.v)}${l.tr ? " · trucked in" : ""}`,
              }),
              el("div.desc", {
                html:
                  l.st === "prime"
                    ? `Prime for about ${left} more days`
                    : '<span class="warn">Gone soft: half price</span>',
              }),
            ),
          );
        })
      : el("div.empty-note", {
          html: `${icon("barn")}<span>Empty. Cut ripe rows to the barn before they go soft.</span>`,
        }),
  );
}

// the rows going soft come first and their Cut takes just those; the rest can wait on show
function rowsToCut(s: State, api: Api) {
  const rows = s.patch.rows
    .map((row, r): [PatchRow, number, ReturnType<typeof P.cutAdvice>] => [
      row,
      r,
      weekendNow(s) ? null : P.cutAdvice(s, r),
    ])
    .filter(([row]) => row.stock.prime > 0)
    .sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0));
  if (!rows.length || s.clock.day < SEP1) return null;
  return el(
    "div.section",
    {},
    el("div.eyebrow", { text: "Ripe in the field" }),
    rows.map(([row, r, adv]) =>
      el(
        "div.row-item",
        {},
        dot(P.displayVariety(row)),
        el(
          "div.grow",
          {},
          el("div.title", { text: `Row ${r + 1} · ${row.stock.prime} prime` }),
          el("div.desc", {
            html: adv
              ? `<span class="warn">${adv.n} go soft before ${saleWord(adv.sale)}</span>`
              : `${Math.round(P.fullness(s, r) * 100)}% full · keeps on show`,
          }),
        ),
        el(
          adv ? "button.btn.small.primary" : "button.btn.small",
          {
            "data-target": `row:${r}`,
            disabled: !P.barnFree(s),
            onclick: () => storeAct(api, r, "cut", adv?.n),
          },
          el("span", { text: adv ? `Cut ${adv.n}` : "Cut" }),
        ),
      ),
    ),
  );
}

function parkingLotOffer(api: Api) {
  return el(
    "div.section",
    {},
    el("div.eyebrow", { text: "The Parking Lot Patch" }),
    el(
      "div.row-item",
      {},
      el(
        "div.grow",
        {},
        el("div.title", {
          text: `40 Classics · ${money(T.events.cat.parking_lot_offer.price)}`,
        }),
        el("div.desc", {
          text: "In the barn tomorrow. Folks might notice they're from the valley.",
        }),
      ),
      el(
        "button.btn.small",
        { onclick: () => doAct(api, { type: "patch/order", lots: 1 }) },
        el("span", { text: "Order" }),
      ),
    ),
  );
}
