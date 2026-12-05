// The out-events' juice: sounds, haptics, floaters, glides, and the toasts and bubbles the patch raises.
import { registerEvent, registerCard } from "../registry.js";
import { bubbleCard } from "../bubble.js";
import { bump } from "../dom.js";
import { label } from "../../sim/calendar.js";
import { rowZ } from "../../sim/layout.js";
import type { State, Card } from "../../sim/types.js";
import type { UiEventOf } from "../types.js";
import { nameOf } from "./shared.js";
import { plinks, floater, glideRow } from "./juice.js";

registerEvent("patch/focus", (ev, api) => {
  if (!api.settings.reduceMotion)
    api.glide(ev.x, ev.z, api.R?.cam?.zoomFor?.(12) ?? ev.zoom);
});
registerEvent("patch/watered", (ev, api) => {
  if (ev.auto) api.toast("The irrigation timer watered the patch.", "", "drop");
});

// several rows scheduled at once (Gran's plan) say so in one pill, not four
let planned: UiEventOf<"patch/planted">[] = [];
registerEvent("patch/planted", (ev, api) => {
  if (!ev.scheduled) {
    api.sound("pop");
    api.haptic(10);
    return;
  }
  if (!planned.length)
    setTimeout(() => {
      const p = planned;
      planned = [];
      const days = p.map((x) => x.day ?? 0).sort((a, b) => a - b),
        first = p[0];
      api.toast(
        p.length === 1 && first
          ? `Row ${first.row + 1}: ${nameOf(first.variety)} goes in on ${label(first.day ?? 0)}.`
          : `${p.length} rows planned, ${label(days[0] ?? 0)} to ${label(days.at(-1) ?? 0)}. Seed is paid each morning one goes in.`,
        "",
        "calendar",
      );
    }, 0);
  planned.push(ev);
  api.sound("tick");
});

// [B] a sowing day: the camera goes to the row (not over an open sheet: that was the player's own Plant)
registerEvent("patch/sowing", (ev, api) => {
  if (!api.currentSheet() && !api.settings.reduceMotion)
    api.glide(ev.x, ev.z, api.R?.cam?.zoomFor?.(15) ?? ev.zoom);
  plinks(api, 3, 1.05);
  api.haptic(10);
});

// [B] a crate filled to its rim while the Patch station is out of sight: the station button bounces
registerEvent("patch/crate", (ev, api) => {
  if (ev.level === 3 && ev.was < 3 && api.currentSheet() !== "row")
    bump(
      document.querySelector<HTMLElement>('[data-target="station:patch"]'),
      "squash",
    );
});

// [B] the two bubbles: Gran's empty-row question (rulings R14) and the June fog job (rulings R8), anchored on the row
const rowAnchor = (_s: State, card: Card) => card.data?.at ?? null;
registerCard("emptyRow", bubbleCard({ anchor: rowAnchor }));
registerCard("fogjob", bubbleCard({ anchor: rowAnchor }));

registerEvent("patch/ripe", (ev, api) => {
  if (ev.first) {
    api.sound("ching", { pitch: ev.weekend ? 1.35 : 1.1 });
    if (ev.weekend) api.haptic(25);
  }
});
registerEvent("patch/cut", (ev, api) => {
  api.sound("thunk");
  floater(api, `${ev.n} → barn`, -1.5, rowZ(ev.row));
});
registerEvent("patch/restock", (ev, api) => {
  plinks(api, 5, 1);
  floater(api, `+${ev.n}`, -1.5, rowZ(ev.row));
});
registerEvent("patch/honey", (_ev, api) => {
  api.sound("plink", { pitch: 1.4 });
});
registerEvent("patch/swarm", (ev, api) => {
  if (ev.state === "landed") api.sound("buzz");
});
registerEvent("patch/shiny", (ev, api) => {
  if (ev.state === "field") api.sound("ching", { pitch: 1.7 });
});
registerEvent("patch/cleared", (ev, api) => {
  api.sound("pop");
  plinks(api, 4, 0.9);
  glideRow(api, ev.row);
});
registerEvent("patch/trucked", (_ev, api) => api.sound("thunk"));

// a bramble row bought in the winter shop clears at once, so you see it happen
registerEvent("bought", (ev, api) => {
  const m = /^row(\d)$/.exec(ev.item || "");
  if (m && m[1])
    api.dispatch({ type: "patch/clear", row: +m[1] - 1, quiet: true });
});
