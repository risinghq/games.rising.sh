// RING UP: the thumb button, "To stand" when your farmer is away, and the receipt that stamps in on every sale.
import { registerFab } from "../registry.js";
import { $, el } from "../dom.js";
import { SPECIES } from "../../sim/story.js";
import { own } from "../../sim/util.js";
import { weekendNow, atStand, queueReady } from "../../sim/season.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { NAMES, dot, money, met, rushOn, go, refusal } from "./ctx.js";

function ringUp(api: Api) {
  const r = api.dispatch({ type: "season/ringUp", quiet: true });
  api.markTouched();
  if (!r.ok) {
    api.toast(refusal(r), "");
    api.sound("tick");
    return;
  }
  if (r.buffered) {
    api.haptic(6);
    api.sound("tick");
  }
}
registerFab({
  id: "ringup",
  priority: 20,
  icon: () => "coin",
  when: (s) => weekendNow(s) && met(s) && atStand(s),
  label: (s: State) => (rushOn(s) ? `Rush ×${s.season.you.rush}` : "Ring up"),
  badge: (s: State) => s.season.queue.length || null,
  cls: (s) => (rushOn(s) ? "season-rush" : queueReady(s) ? "season-ready" : ""),
  onTap: ringUp,
});
registerFab({
  id: "standback",
  priority: 19,
  icon: () => "back",
  when: (s) => weekendNow(s) && met(s) && !atStand(s),
  label: (s: State) =>
    s.season.farmer.tasks.some((t) => t.k === "go" && t.to === "stand")
      ? "On way"
      : "To stand",
  badge: (s: State) => s.season.queue.length || null,
  cls: (s: State) =>
    `sage${s.season.queue.length >= 3 ? " season-urgent" : ""}`,
  onTap: (api) => {
    if (go(api, "stand").ok) api.haptic(10);
  },
});

export function receipt(
  api: Api,
  ev: { id: number; rush: number; amount: number; tips: number },
) {
  const s = api.s(),
    f = s?.season.families.find((x) => x.id === ev.id);
  const items: Record<string, number> = {};
  for (const c of f?.cart || []) {
    const k = `${c.v}${c.soft ? " (soft)" : ""}`;
    items[k] = (items[k] || 0) + 1;
  }
  const box = el(
    "div.season-receipt",
    { "aria-hidden": "true" },
    el("div.rhead", {
      text: f ? `${own(SPECIES, f.species)?.one ?? f.species} family` : "Sold",
    }),
    ...Object.entries(items).map(([k, n], i) =>
      el(
        "div.ritem",
        { style: { animationDelay: `${60 + i * 70}ms` } },
        dot(k.split(" ")[0]),
        el("span", {
          text: `${own(NAMES, k.split(" ")[0] ?? "") || k}${k.includes("soft") ? " (soft)" : ""}${n > 1 ? ` ×${n}` : ""}`,
        }),
      ),
    ),
    ev.rush >= 2
      ? el("div.rrush", { text: `Rush ×${ev.rush} · tip ${money(ev.tips)}` })
      : null,
    el(
      "div.rtotal",
      {},
      el("span", { text: "Total" }),
      el("b", { text: money(ev.amount) }),
    ),
  );
  $("#game-ui")?.append(box);
  const old = [...document.querySelectorAll(".season-receipt")];
  old.slice(0, -3).forEach((n) => n.remove());
  old.forEach((n, i) => {
    if (n instanceof HTMLElement)
      n.style.setProperty("--stack", String(old.length - 1 - i));
  });
  setTimeout(() => {
    box.classList.add("out");
    setTimeout(() => box.remove(), 350);
  }, 1300);
}
