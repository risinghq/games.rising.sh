// What a button does to the patch: dispatch, then the sound and haptic that say it worked.
import type { Action } from "../../sim/types.js";
import type { Api, WeekendHook } from "../types.js";
import { weekendNow } from "./shared.js";
import { plinks, floater } from "./juice.js";

/**
 * Seam for the season slice: on weekend days your farmer must walk to a row to cut or restock it (design §7).
 * Set rowHooks.weekend = (api, row, what) => {...} ('cut' | 'restock') and the Row and Barn sheets route those taps
 * through it; without it they dispatch patch/cut and patch/restock directly.
 */
export const rowHooks: { weekend: WeekendHook | null } = { weekend: null };

export function doAct(api: Api, a: Action) {
  const r = api.dispatch(a);
  if (r.ok) {
    api.sound(a.type === "patch/milk" ? "plink" : "pop");
    api.haptic(10);
  }
  return r;
}

export function storeAct(api: Api, r: number | null, what: string, n?: number) {
  const s = api.s();
  if (s && weekendNow(s) && rowHooks.weekend) {
    rowHooks.weekend(api, r ?? undefined, what);
    return;
  }
  const extra = n !== undefined && n > 0 ? { n } : {};
  if (what === "cut" && r != null)
    doAct(api, { type: "patch/cut", row: r, ...extra });
  else doAct(api, { type: "patch/restock", row: r ?? undefined, ...extra });
}

export function collectHoney(api: Api) {
  const r = api.dispatch({ type: "patch/honey" });
  if (!r.ok) return;
  const jars = typeof r.jars === "number" ? r.jars : 0;
  plinks(api, Math.min(6, jars), 1.1);
  api.haptic(12);
  floater(
    api,
    `+${jars} jar${jars > 1 ? "s" : ""}`,
    -4.8,
    -16.2,
    "good big",
    1.8,
  );
}
