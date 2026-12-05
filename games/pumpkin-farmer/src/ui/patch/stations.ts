// The Patch / Barn / Hives stations and what tapping them in the world does.
import { registerStation, registerTap } from "../registry.js";
import { T } from "../../sim/tuning.js";
import { label, dayOf } from "../../sim/calendar.js";
import * as P from "../../sim/patch.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { Hit } from "../../render/types.js";
import { live, weekendNow } from "./shared.js";
import { collectHoney } from "./acts.js";
import { defaultRow } from "./row/state.js";

registerStation({
  id: "patch",
  label: "Patch",
  icon: "patch",
  order: 20,
  key: "p",
  sheet: "row",
  visible: (s: State) => !!s.unlocks.patch && live(s),
  badge: (s: State) => (s.patch.rows.some((row) => row.bugs > 0) ? "!" : null),
  onTap: (api: Api) => {
    const s = api.s();
    if (s) api.openSheet("row", defaultRow(s));
  },
});
registerStation({
  id: "barn",
  label: "Barn",
  icon: "barn",
  order: 24,
  key: "b",
  visible: (s: State) => !!s.unlocks.barn && live(s),
  badge: (s) => P.barnStock(s, null, { soft: true }) || null,
  onTap: (api: Api) => api.openSheet("barn"),
});
registerStation({
  id: "hives",
  label: "Hives",
  icon: "hives",
  order: 30,
  visible: (s: State) => !!s.unlocks.hives && live(s) && !weekendNow(s),
  badge: (s: State) =>
    s.patch.honeyReady >= 1 ? Math.floor(s.patch.honeyReady) : null,
  onTap: (api: Api) => api.openSheet("hives"),
});

// [B] a locked row or barn answers as a poke (track D writes the answer, with the day it opens); until D lands, a plain toast
function lockedPoke(api: Api, id: string, hit: Hit, fallback: string) {
  const r = api.dispatch({
    type: "world/poke",
    id,
    row: typeof hit.id === "number" ? hit.id : null,
    quiet: true,
  });
  if (r.ok && typeof r.text === "string")
    api.captionAt?.({ x: hit.x ?? 0, y: 0.6, z: hit.z ?? 0 }, r.text);
  else if (!r.ok) api.toast(fallback, "");
}

registerTap("row", (hit, api) => {
  const s = api.s();
  if (!s) return;
  if (!s.unlocks.patch) {
    lockedPoke(
      api,
      "row",
      hit,
      `Good dirt. Gran plans October on ${label(dayOf(T.story.y1.plant))}.`,
    );
    return;
  }
  api.openSheet("row", hit.id); // (a row with bugs shows its squish buttons in the sheet)
});
registerTap("barn", (hit, api) => {
  if (api.s()?.unlocks.barn) api.openSheet("barn");
  else
    lockedPoke(api, "barn", hit, "Gran will show you the barn in September.");
});
registerTap("hives", (_hit, api) => {
  const s = api.s();
  if (!s) return;
  if (s.patch.honeyReady >= 1 && (s.unlocks.hives || s.clock.year > 1))
    collectHoney(api);
  else if (s.unlocks.hives) api.openSheet("hives");
});
