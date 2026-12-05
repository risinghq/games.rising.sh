// The weekend station bar (Stand · Patch · Barn · Giant · Lot). Tapping a station sends your farmer sprinting there; the
// other slices' stations and taps get the same walk. Also the restock haul: the camera shows the wagon being loaded.
import { REG, registerStation, registerTap } from "../registry.js";
import { rowHooks } from "../patch/index.js";
import { rowZ } from "../../sim/layout.js";
import { weekendNow } from "../../sim/season.js";
import type { State } from "../../sim/types.js";
import type { Api, WeekendHook } from "../types.js";
import type { Hit } from "../../render/types.js";
import { S, met, unlocked, go, refusal } from "./ctx.js";

registerStation({
  id: "stand",
  label: "Stand",
  icon: "stand",
  order: 5,
  key: "t",
  sheet: "stand",
  visible: (s) => weekendNow(s) && met(s),
  badge: (s: State) => s.season.queue.length || null,
  onTap: (api: Api) => {
    go(api, "stand");
    api.openSheet("stand");
  },
});
registerStation({
  id: "lot",
  label: "Lot",
  icon: "lot",
  order: 40,
  key: "l",
  sheet: "lot",
  visible: (s) => weekendNow(s) && unlocked(s, "route46"),
  badge: (s: State) =>
    s.season.road.q >= S.road.amber ? s.season.road.q : null,
  onTap: (api: Api) => {
    go(api, "lot");
    api.openSheet("lot");
  },
});
// On weekends the other slices' stations and taps send your farmer too (they still open their own sheets).
function weekendWrap(
  kind: string,
  id: string,
  dest: (s: State | null, hit?: Hit) => [to: string, row?: number],
) {
  const defs = kind === "station" ? REG.stations : null;
  const def = defs ? defs.find((d) => d.id === id) : null;
  if (kind === "station" && def) {
    const orig = def.onTap;
    def.onTap = (api: Api) => {
      const s = api.s();
      if (s && weekendNow(s) && met(s)) go(api, ...dest(s));
      orig(api);
    };
  }
  if (kind === "tap") {
    const orig = REG.taps.get(id);
    registerTap(id, (hit, api: Api, e) => {
      const s = api.s();
      if (s && weekendNow(s) && met(s)) go(api, ...dest(s, hit));
      orig?.(hit, api, e);
    });
  }
}
weekendWrap("station", "patch", () => ["patch"]);
weekendWrap("station", "barn", () => ["barn"]);
weekendWrap("station", "giant", () => ["giant"]);
weekendWrap("tap", "row", (_s, hit) => [
  "row",
  typeof hit?.id === "number" ? hit.id : undefined,
]);
weekendWrap("tap", "barn", () => ["barn"]);
weekendWrap("tap", "giant", () => ["giant"]);
registerTap("stand", (_hit, api) => {
  const s = api.s();
  if (s && weekendNow(s) && met(s)) {
    go(api, "stand");
    api.openSheet("stand");
  }
});
registerTap("lot", (_hit, api) => {
  const s = api.s();
  if (s && weekendNow(s) && unlocked(s, "route46")) {
    go(api, "lot");
    api.openSheet("lot");
  }
});
// the Row and Barn sheets' Cut / Restock buttons: on weekends your farmer has to walk there (design §7)
let haul: { t: number } | null = null; // a restock the player ordered: the camera shows it land (design §13 "Restock")
const weekendHooks: { weekend: WeekendHook | null } = rowHooks;
weekendHooks.weekend = (api, row, what) => {
  const r =
    what === "cut"
      ? api.dispatch({
          type: "season/cut",
          row: typeof row === "number" ? row : -1,
          quiet: true,
        })
      : api.dispatch({
          type: "season/restock",
          ...(typeof row === "number" ? { row } : {}),
          quiet: true,
        });
  if (!r.ok) {
    api.toast(refusal(r), "bad");
    api.sound("thunk");
    return;
  }
  api.haptic(10);
  api.sound("pop");
  api.toast(
    what === "cut"
      ? "On it: cutting ripe fruit to the barn."
      : "On it: loading 12 at the barn.",
    "",
    what === "cut" ? "barn" : "pumpkin",
  );
  // the order is given: the sheet steps aside so you can watch the wagon go
  if (what === "restock") {
    haul = { t: performance.now() };
    if (api.currentSheet() === "barn" || api.currentSheet() === "row")
      api.closeSheet();
  }
};
// frame the barn door and the row's end together as the wagon is loaded, so the fruit pop into the row on screen (unless
// you've moved the camera since)
const BARN_DOOR = { x: -14, z: -11.2 },
  ROW_END = -6;
export function frameHaul(api: Api, row: number | null | undefined) {
  const cam = api.R?.cam;
  if (!haul || row == null || !cam?.zoomFor || (cam.touchedAt ?? 0) > haul.t)
    return;
  const z = rowZ(row);
  api.glide(
    (BARN_DOOR.x + ROW_END) / 2,
    (BARN_DOOR.z + z) / 2,
    cam.zoomFor(
      Math.max(14, Math.hypot(ROW_END - BARN_DOOR.x, z - BARN_DOOR.z) + 4),
    ),
    800,
  );
}
// the foghorn three times in five seconds: coyote pups howl back, skunks startle
export const haulLanded = () => {
  haul = null;
};
