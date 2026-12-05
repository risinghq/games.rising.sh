// The hub: Seeds, Grange, Hardware, KQSC, Almanac.
import { el, icon, fmt, bump } from "../dom.js";
import { T } from "../../sim/tuning.js";
import { LINES, SPEAKERS } from "../../sim/story.js";
import {
  CATALOGUE,
  blocker,
  count,
  forYear,
  hired,
  priceOf,
  goatCut,
} from "../../sim/economy.js";
import { seedCard, commas } from "../../sim/genetics.js";
import { judgesFor } from "../../sim/weighoff.js";
import { genYear } from "../../sim/weather.js";
import { PATCH_LINES as PL } from "../../sim/patch.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { ItemId, ShopId, HireId } from "../../sim/state.js";
import type { CatalogueItem } from "../../sim/economy.js";
import { LW, UI } from "./ctx.js";
import { type Seed } from "./halloween.js";
import { ownedKey } from "./pages.js";

// ------------------------------------------------------------ the hub: Seeds · Grange · Hardware · KQSC · Almanac
const TABS = ["seeds", "grange", "hardware", "kqsc", "almanac"];
export function hubPage(s: State, api: Api, rerender: () => void) {
  const tab = UI.tab || "seeds",
    fy = forYear(s);
  const tabs = el(
    "div.seg.wi-tabs",
    { role: "tablist" },
    TABS.filter((t) => t !== "grange" || fy >= T.genetics.grange.fromYear).map(
      (t) =>
        el(
          "button",
          {
            class: t === tab ? "on" : null,
            role: "tab",
            onclick: () => {
              UI.tab = t;
              api.sound("tick");
              rerender();
            },
          },
          own(LW.hubTabs, t) ?? t,
        ),
    ),
  );
  const PAGES2: Record<
    string,
    (s: State, api: Api, rerender: () => void) => (HTMLElement | null)[]
  > = {
    seeds: seedsTab,
    grange: grangeTab,
    hardware: (a, b, c) => shopTab(a, b, c, "hardware"),
    kqsc: (a, b, c) => shopTab(a, b, c, "kqsc"),
    almanac: (a) => almanacTab(a),
  };
  const body = (own(PAGES2, tab) ?? seedsTab)(s, api, rerender);
  return [
    el(
      "div.wi-title",
      {},
      el("div.eyebrow", { text: `Winter · before year ${fy}` }),
      el("h1", { text: "The winter hub" }),
    ),
    el("div.wi-cash", {
      html: `${icon("coin")}<span>${fmt.money(s.cash)} in the tin</span>${s.loan.owed > 0 ? `<small>Gran's tin: ${fmt.money(s.loan.owed)} owed</small>` : ""}`,
    }),
    tabs,
    el("div.wi-tab", {}, body),
  ];
}
function seedsTab(s: State, api: Api, rerender: () => void) {
  const S = s.genetics,
    fy = forYear(s),
    two = !!s.owned.plot2;
  const latest = Math.max(
    0,
    ...S.seeds.filter((x) => x.source === "own").map((x) => x.year),
  );
  const groups: [string, Seed[]][] = [
    [
      "This year's lot",
      S.seeds.filter((x) => x.source === "own" && x.year === latest),
    ],
    [
      "From the Grange",
      S.seeds.filter((x) => x.source === "grange" || x.source === "mystery"),
    ],
    ["Grandpa's tin", S.seeds.filter((x) => x.source === "tin")],
    [
      "Older seeds",
      S.seeds.filter((x) => x.source === "own" && x.year !== latest),
    ],
    ["On the porch", S.seeds.filter((x) => x.source === "moss")],
  ];
  const sell = fy >= T.genetics.sales.fromYear;
  const pick = (id: string, plot: number) => {
    const r = api.dispatch({ type: "genetics/choose", id, plot });
    if (r.ok) {
      api.sound("plink");
      api.haptic(10);
      api.dispatch({ type: "story/goalDone", id: "carve" });
      rerender();
    }
  };
  return [
    el("p.wi-note", { text: LW.autoSeed }),
    ...groups
      .filter(([, xs]) => xs.length)
      .map(([title, xs]) =>
        el(
          "div.wi-sec",
          {},
          el("div.eyebrow", { text: title }),
          ...xs.map((x, i) => {
            const c = seedCard(x),
              on1 = S.plant[0] === x.id,
              on2 = S.plant[1] === x.id;
            const prev = xs[i - 1],
              sib = i > 0 && prev?.name === x.name,
              n = xs.slice(0, i + 1).filter((y) => y.name === x.name).length;
            const facts = sib
              ? [el("span", { text: "Same mother and father as above." })]
              : [
                  c.pedigree !== `${c.title} (open)`
                    ? el("span", { text: c.pedigree })
                    : null,
                  el("span", {
                    text: [
                      c.weightText,
                      c.pct,
                      c.colour,
                      c.shape,
                      `father: ${c.father}`,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  }),
                ];
            return el(
              "div.wi-seedcard",
              {
                class:
                  [on1 || on2 ? "on" : "", sib ? "sib" : ""].join(" ").trim() ||
                  null,
              },
              el(
                "div.grow",
                {},
                el("b", { text: sib ? `${c.title}, seed ${n}` : c.title }),
                ...facts,
                el(
                  "div.wi-chips",
                  {},
                  el("span.chip", {
                    class: c.plump === "Plump" ? "gold" : null,
                    text: c.plump,
                  }),
                  c.inbred ? el("span.chip.bad", { text: c.inbred }) : null,
                ),
              ),
              el(
                "div.wi-seedbtns",
                {},
                el("button.btn", {
                  class: on1 ? "sage" : null,
                  text: on1 ? "Planting" : two ? "Plot 1" : "Plant this",
                  onclick: () => pick(x.id, 1),
                }),
                two
                  ? el("button.btn", {
                      class: on2 ? "sage" : null,
                      text: on2 ? "Plot 2 ✓" : "Plot 2",
                      onclick: () => pick(x.id, 2),
                    })
                  : null,
                sell && x.source === "own" && x.mother?.weight
                  ? el("button.btn.ghost", {
                      text: "Sell",
                      onclick: () => {
                        const r = api.dispatch({
                          type: "genetics/sell",
                          id: x.id,
                        });
                        if (r.ok) {
                          api.toast(
                            `Sold for ${fmt.money(typeof r.value === "number" ? r.value : 0)}`,
                            "good",
                            "coin",
                          );
                          rerender();
                        }
                      },
                    })
                  : null,
              ),
            );
          }),
        ),
      ),
  ];
}
function grangeTab(s: State, api: Api, rerender: () => void) {
  const offers = s.genetics.offers || [];
  const items = Object.values(CATALOGUE).filter(
    (it) => it.tab === "grange" && it.from <= forYear(s),
  );
  return [
    el("p.wi-note", {
      text: "Seed lots and pollen from the rival lines, named by their last official weights.",
    }),
    el(
      "div.wi-sec",
      {},
      el("div.eyebrow", { text: "Seeds and pollen" }),
      ...offers.map((o) =>
        el(
          "div.wi-item",
          { class: o.bought ? "owned" : null },
          el(
            "div.grow",
            {},
            el("b", { text: o.name }),
            el("span", {
              text:
                o.kind === "pollen"
                  ? "Pollen pack: cross her with this line next July."
                  : o.kind === "mystery"
                    ? "Who knows. Not the raccoons. Allegedly."
                    : `A seed lot of ${o.genomes?.length || 3}. Plant one next spring.`,
            }),
          ),
          el("button.btn", {
            class: o.bought ? "sage" : "primary",
            disabled: o.bought || s.cash < o.price ? true : null,
            text: o.bought ? "Bought" : fmt.money(o.price),
            onclick: (e) => {
              const r = api.dispatch({ type: "genetics/buy", id: o.id });
              if (r.ok) {
                if (e.currentTarget instanceof HTMLElement)
                  bump(e.currentTarget);
                api.haptic(15);
                rerender();
              }
            },
          }),
        ),
      ),
    ),
    shopList(s, api, rerender, items),
  ];
}
function shopTab(s: State, api: Api, rerender: () => void, tab: string) {
  const items = Object.values(CATALOGUE).filter(
    (it) => it.tab === tab && it.from <= forYear(s) && it.where === "winter",
  );
  const later = Object.values(CATALOGUE).filter(
    (it) => it.tab === tab && it.where !== "winter" && it.from <= forYear(s),
  );
  return [
    shopList(s, api, rerender, items),
    later.length
      ? el(
          "div.wi-sec",
          {},
          el("div.eyebrow", { text: "Booked during the season" }),
          ...later.map((it) =>
            el(
              "div.wi-item.later",
              {},
              el(
                "div.grow",
                {},
                el("b", { text: it.name }),
                el("span", { text: it.desc }),
              ),
              el("span.wi-price", { text: `${fmt.money(it.price)}/${it.per}` }),
            ),
          ),
        )
      : null,
    el("p.wi-note", {
      text:
        "Coming later: " +
        (Object.values(CATALOGUE)
          .filter((it) => it.tab === tab && it.from > forYear(s))
          .map((it) => it.name)
          .join(", ") || "nothing. You have seen it all."),
    }),
  ];
}
function shopList(
  s: State,
  api: Api,
  rerender: () => void,
  items: CatalogueItem[],
) {
  const fy = forYear(s);
  return el(
    "div.wi-sec",
    {},
    ...items.map((it) => {
      const id: ItemId = it.id;
      const why = blocker(s, id),
        hire = it.kind === "hire",
        owned = hire
          ? hired(s, id, fy)
          : it.per === "year"
            ? ownedKey(s.owned, id) && s.owned[id] === fy
            : count(s, id) >= (it.max || 1);
      const label = owned
        ? hire
          ? "Hired"
          : "Owned"
        : fmt.money(priceOf(s, id)) +
          (it.per === "season" ? "/season" : it.per === "year" ? "/year" : "");
      const n =
        !hire && (it.max || 1) > 1 ? ` (${count(s, id)}/${it.max})` : "";
      // [A] a bramble row Pamela grazed is cheaper to clear (plan §3.3): the first time the player sees Row 5, with her in it
      const cut = owned ? 0 : goatCut(s, id);
      return el(
        "div.wi-item",
        { class: owned ? "owned" : null },
        el(
          "div.grow",
          {},
          el("b", { text: it.name + n }),
          el("span", { text: it.desc }),
          cut
            ? el("small.goat", {
                text: `${fmt.money(it.price)} less ${fmt.money(cut)}: Pamela cleared some`,
              })
            : null,
          why && !owned && why !== "not enough cash"
            ? el("small", { text: why })
            : null,
        ),
        el("button.btn", {
          class: owned ? "sage" : "primary",
          disabled: why ? true : null,
          text: label,
          "aria-label": `${it.name}: ${label}`,
          onclick: (e) => {
            const isHireId = (k: ItemId): k is HireId =>
              Object.hasOwn(T.hires, k);
            const isShopId = (k: ItemId): k is ShopId =>
              Object.hasOwn(T.shop, k);
            const r = hire
              ? isHireId(id)
                ? api.dispatch({ type: "economy/hire", who: id })
                : { ok: false }
              : isShopId(id)
                ? api.dispatch({ type: "economy/buy", item: id })
                : { ok: false };
            if (r.ok) {
              if (e.currentTarget instanceof HTMLElement) bump(e.currentTarget);
              api.haptic(15);
              api.toast(
                `${hire ? "Hired" : "Bought"}: ${it.name}`,
                "good",
                "coin",
              );
              rerender();
            }
          },
        }),
      );
    }),
  );
}
function almanacTab(s: State) {
  const y = forYear(s),
    nf = s.patch?.nextFad,
    mood =
      y >= T.weather.archetypeFromYear
        ? own(LINES.moss.mood, genYear(s.seed, y).hint)
        : null;
  return [
    el(
      "div.wi-sec",
      {},
      el("div.eyebrow", { text: `Year ${y}` }),
      nf
        ? el(
            "div.wi-item",
            {},
            el(
              "div.grow",
              {},
              el("b", { text: "The fad" }),
              el("span", {
                text: `${(PL.names ? own(PL.names, nf.variety ?? "") : undefined) || nf.variety}, ${Math.round(nf.confidence * 100)}% sure (Edna)`,
              }),
            ),
          )
        : null,
      el(
        "div.wi-item",
        {},
        el(
          "div.grow",
          {},
          el("b", { text: "The judges" }),
          el("span", {
            text: judgesFor(y)
              .map((j) => own(SPEAKERS, j)?.name || j)
              .join(", "),
          }),
        ),
      ),
      mood
        ? el(
            "div.wi-item",
            {},
            el(
              "div.grow",
              {},
              el("b", { text: "Marlene's mood" }),
              el("span", { text: `Old Moss: "${mood}"` }),
            ),
          )
        : null,
      el(
        "div.wi-item",
        {},
        el(
          "div.grow",
          {},
          el("b", { text: "The Cove record" }),
          el("span", {
            text: `${commas(s.weighoff?.record?.W ?? 1612)} lb, ${s.weighoff?.record?.who ?? "Vance Sr."}, ${s.weighoff?.record?.you ? `year ${s.weighoff.record.year}` : "1987"}`,
          }),
        ),
      ),
    ),
  ];
}
