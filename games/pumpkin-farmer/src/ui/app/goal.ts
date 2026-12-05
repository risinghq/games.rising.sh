// Tapping the Next-up chip shows you where. It points and never taps for you (plan P10: the "Water the patch" chip
// used to water): it opens the station's sheet, where the taught control pulses and scrolls into view, or glides to
// the place, and pings the control it means.
import { REG } from "../registry.js";
import { bump } from "../dom.js";
import type { StoryGoal } from "../../sim/state.js";
import type { Api } from "../types.js";
import type { Parts } from "./state.js";

export function followGoal(api: Api, ui: Parts, g: StoryGoal | null) {
  const t = g?.target;
  api.markTouched();
  if (!t) return;
  const key = `${t.kind}:${t.id}`;
  if (t.kind === "station") {
    // opening a station's sheet is what tapping the station does: navigation, never the lesson's action
    const st = REG.stations.find((x) => x.id === t.id),
      sheet = st?.sheet || t.id,
      cur = api.s();
    if (ui.sheets.id !== sheet) {
      if (cur && st?.visible?.(cur)) st.onTap(api);
      else if (typeof sheet === "string" && REG.sheets.has(sheet))
        api.openSheet(sheet, "arg" in t ? t.arg : undefined);
    }
  } else if (t.kind === "row" && REG.sheets.has("row"))
    api.openSheet("row", t.id); // squish row N, cut row N: its sheet
  else if (t.x != null && t.z != null) api.glide(t.x, t.z, t.zoom);
  else if (
    t.kind !== "fab" &&
    t.kind !== "hud" &&
    typeof t.id === "string" &&
    REG.sheets.has(t.id)
  )
    api.openSheet(t.id, "arg" in t ? t.arg : undefined);
  else if (t.kind !== "fab" && t.kind !== "hud") api.R.cam?.frame?.(t.kind);
  requestAnimationFrame(() =>
    document
      .querySelectorAll(
        `[data-target="${CSS.escape(key)}"]${t.control ? `, [data-control="${CSS.escape(t.control)}"]` : ""}`,
      )
      .forEach((n) => {
        if (!(n instanceof HTMLElement) || n.offsetParent === null) return;
        bump(n, "goal-ping");
        setTimeout(() => n.classList.remove("goal-ping"), 1600);
      }),
  );
}
