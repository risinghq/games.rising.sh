// Water (design §4): the bill, watering and the moisture each day.
import { T } from "../tuning.js";
import { clamp, round3 } from "../util.js";
import { has, spend } from "../economy.js";
import type { State, Ctx } from "../types.js";
import { D, P } from "./ctx.js";
import { frozen } from "./growth.js";
import { PATCH_LINES as LINES } from "./lines.js";
import { plantedRows } from "./rows.js";

// ------------------------------------------------------------ water (§4)
export const waterBill = (s: State) => P.water.perRow * plantedRows(s);
export function water(s: State, ctx: Ctx, auto = false) {
  const bill = waterBill(s);
  if (!spend(s, ctx, bill, "water")) return false;
  s.patch.moisture = round3(Math.min(1, s.patch.moisture + P.water.add));
  s.patch.watered++;
  ctx.emit({ type: "patch/watered", auto, M: s.patch.moisture });
  return true;
}
export function moistureDay(s: State, ctx: Ctx) {
  const M = P.moisture,
    w = s.weather,
    pa = s.patch;
  if (!pa.wet || frozen(s)) return;
  const before = pa.moisture;
  pa.moisture = round3(
    clamp(
      pa.moisture -
        (M.base + M.sun * (1 - w.f) + M.heat * (w.heat ? 1 : 0)) +
        M.rain * (w.rain ? 1 : 0),
      0,
      1,
    ),
  );
  if (
    has(s, "irrigation") &&
    pa.moisture < T.shop.irrigation.below &&
    plantedRows(s)
  )
    water(s, ctx, true);
  // (not on the last night of September: from Oct 1 Gran keeps the hose going and the Water button is gone)
  if (
    before >= M.dry &&
    pa.moisture < M.dry &&
    s.unlocks.patchWater &&
    plantedRows(s) &&
    s.clock.day + 1 < D(M.frozenFrom)
  )
    ctx.alert("thirsty", { text: LINES.toast.thirsty, cls: "warn" });
}
