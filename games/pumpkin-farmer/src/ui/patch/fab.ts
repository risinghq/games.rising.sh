// The "Water" button with its moisture ring.
import { registerFab, registerEvent } from "../registry.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { TP, planted } from "./shared.js";
import { plinks, floater } from "./juice.js";

const thirsty = (s: State) => s.patch.moisture < TP.moisture.dry;
const waterable = (s: State) =>
  s.patch.rows.filter((row) => planted(row) && row.stage !== "done").length;

// [B] the weekend the last dry slip named, while it is fresh (the slip alert's out-event is remembered here)
let lastSlip: { y: number; d: number; w: number | undefined } | null = null;
const drySlip = (s: State) =>
  lastSlip &&
  lastSlip.y === s.clock.year &&
  s.clock.day - lastSlip.d <= TP.shelf.slipEveryDays
    ? lastSlip.w
    : null;
registerEvent("alert", (ev, api) => {
  if (ev.id === "shelfSlip" && ev.cause === "dry") {
    const s = api.s();
    if (s) lastSlip = { w: ev.w, d: s.clock.day, y: s.clock.year };
  }
});

registerFab({
  id: "water",
  priority: 10,
  icon: () => "drop",
  when: (s: State) =>
    s.clock.phase === "grow" &&
    !!s.unlocks.patchWater &&
    s.patch.wet &&
    waterable(s) > 0,
  label: (s) => (thirsty(s) ? "Thirsty" : "Water"),
  ring: (s: State) => s.patch.moisture,
  cls: (s) => (thirsty(s) ? "thirsty" : "water"),
  // [B] a weekend slipping for want of water says which, on the button that saves it
  badge: (s: State) => {
    const w = thirsty(s) ? drySlip(s) : null;
    return w != null ? `W${w + 1}` : `$${TP.water.perRow * waterable(s)}`;
  },
  onTap: (api: Api) => {
    const s = api.s();
    if (!s) return;
    const before = s.patch.moisture,
      r = api.dispatch({ type: "patch/water" });
    if (!r.ok) return;
    plinks(api, 4, 0.8);
    api.haptic(14);
    floater(
      api,
      `+${Math.round((s.patch.moisture - before) * 100)}% water`,
      -1.5,
      2,
      "good",
    );
    api.R?.fx?.({ type: "ripple", x: -1.5, z: 2, color: 0x9cc6d6 });
  },
});
