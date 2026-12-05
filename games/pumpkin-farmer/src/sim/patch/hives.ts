// Hives and honey (design §1, §5).
import { round3 } from "../util.js";
import { count } from "../economy.js";
import type { State, Ctx } from "../types.js";
import { P } from "./ctx.js";
import { PATCH_LINES as LINES } from "./lines.js";

// ------------------------------------------------------------ hives and honey (§1, §5)
export function syncHives(s: State) {
  s.patch.hives = Math.min(
    P.hives.max,
    P.hives.start + count(s, "hive") + (s.patch.freeHives || 0),
  );
}
export function honeyDay(s: State, ctx: Ctx) {
  const pa = s.patch,
    H = P.hives;
  if (s.weather.f >= H.honeyF) return;
  const cap = pa.hives * H.cap,
    before = pa.honeyReady;
  pa.honeyReady = round3(Math.min(cap, pa.honeyReady + pa.hives * H.jarPerDay));
  if (!s.unlocks.hives) return;
  if (Math.floor(pa.honeyReady) > Math.floor(before))
    ctx.emit({ type: "patch/honey", ready: Math.floor(pa.honeyReady) });
  if (before < cap && pa.honeyReady >= cap)
    ctx.alert("honeyFull", {
      text: LINES.toast.honeyFull,
      cls: "good",
      calm: true,
    });
}
