// The Halloween screen: the seed lot, trick-or-treaters.
import { $, el, icon } from "../dom.js";
import { registerScreen, registerTap, registerEvent } from "../registry.js";
import { seedCard } from "../../sim/genetics.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { carvePanel, restoreCarving } from "./carving.js";
import { LW, UI } from "./ctx.js";

function lotRow(s: State) {
  // (after a reload the lot comes from the save: the carving's own list is gone with the page)
  const ids = UI.lot?.length ? UI.lot : s.winter.lot || [],
    seeds = ids.flatMap((id) => {
      const x = s.genetics.seeds.find((y) => y.id === id);
      return x ? [x] : [];
    });
  if (!seeds.length) return el("p.wi-note", { text: LW.noSeeds });
  const row = el(
    "div.wi-lot",
    {},
    seeds.map((x, i) => seedTile(x, i)),
  );
  return el(
    "div",
    {},
    el("p.wi-note", {
      html: `${icon("pumpkin", "s")} <span>${LW.seeds.replace("{short}", `<b>${seeds[0]?.short ?? ""}</b>`)}</span>`,
    }),
    row,
  );
}
export type Seed = Parameters<typeof seedCard>[0];
function seedTile(x: Seed, i: number) {
  const c = seedCard(x);
  return el(
    "div.wi-seed",
    { style: { animationDelay: `${i * 0.18}s` } },
    el("b", { text: c.plump }),
    el("span", { text: c.colour }),
    el("i", { text: c.father === "open" ? "open" : c.father }),
  );
}

registerScreen("halloween", {
  auto: (s: State) => s.clock.phase === "halloween",
  build(node, s: State, api: Api) {
    UI.api = api;
    node.classList.add("wi", "wi-night");
    document.body.classList.add("wi-on");
    UI.hwStage = null;
    if (s.winter.carved) restoreCarving(api, s);
    this.update?.(node, s, api);
  },
  update(node, s: State, api: Api) {
    const st = s.winter.stage;
    if (st !== UI.hwStage) {
      UI.hwStage = st;
      node.innerHTML = "";
      if (st === "carve") node.append(carvePanel(s, api));
      else {
        UI.lotNode = el(
          "div.wi-treats.card",
          {},
          el(
            "div.wi-head",
            {},
            el("div.eyebrow", { text: "Halloween night" }),
            el("h2", { text: "Trick-or-treat!" }),
          ),
          lotRow(s),
          el("p.wi-note", { html: `${icon("sparkle", "s")} ${LW.treats}` }),
          (UI.candy = el("p.wi-candy", { text: "" })),
        );
        node.append(UI.lotNode);
        UI.lot?.forEach((_x, i) =>
          setTimeout(
            () => api.sound("plink", { pitch: 1 + i * 0.08 }),
            200 + i * 180,
          ),
        );
      }
    }
    if (UI.candy) {
      const c = s.winter.candy || 0;
      const t = c ? `Candy handed out: ${c}` : "";
      if (UI.candy.textContent !== t) UI.candy.textContent = t;
    }
    const tray = $("#tray")?.getBoundingClientRect(),
      card = node.firstElementChild?.getBoundingClientRect();
    if (tray && card) {
      const sig = `${Math.round(card.top)}|${innerWidth}`;
      if (sig !== UI.hwInset) {
        UI.hwInset = sig;
        api.R?.cam?.setInset?.(
          innerWidth >= 900
            ? innerHeight - tray.top + 6
            : innerHeight - card.top + 6,
          60,
          innerWidth >= 900 ? innerWidth - card.left + 8 : 0,
        );
      }
      node.style.setProperty(
        "--wi-bottom",
        `${Math.max(80, innerHeight - tray.top + 8)}px`,
      );
    }
  },
  onClose(api: Api) {
    document.body.classList.remove("wi-on");
    UI.hwStage = null;
    UI.hwInset = "";
    UI.candy = null;
    api?.R?.cam?.setInset?.(0, 0, 0);
  },
});
// tap a group of trick-or-treaters: candy!
registerTap("treat", (hit, api: Api) => {
  const g = +String(hit.id).replace("treat", "") || 0;
  if (api.dispatch({ type: "winter/treat", group: g, quiet: true }).ok) {
    api.sound("plink", { pitch: 1.2 });
    api.haptic(12);
    api.toast(
      LW.candy.replace(
        "{kids}",
        own(
          LW.kids,
          own({ 0: "raccoon", 1: "possum", 2: "owl" }, String(g)) ?? "",
        ) ?? "kids",
      ),
      "good",
      "sparkle",
    );
  }
});
// a reload after Done: her face is still carved
registerEvent("phase", (ev) => {
  if (ev.to !== "halloween") return;
  UI.lot = [];
  UI.lotShown = 0;
});
