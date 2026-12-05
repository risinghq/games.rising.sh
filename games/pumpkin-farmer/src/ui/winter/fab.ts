// The FAB: Next, Goodnight, Year N+1.
import { registerFab } from "../registry.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";

// ------------------------------------------------------------ the FAB: Next, Goodnight, Year N+1
registerFab({
  id: "winter",
  priority: 40,
  when: (s: State) =>
    s.clock.phase === "halloween" || s.clock.phase === "winter",
  label: (s: State) =>
    s.clock.phase === "halloween"
      ? s.winter.stage === "carve"
        ? ""
        : "Bedtime"
      : s.winter.stage === "hub"
        ? `Year ${s.clock.year + 1}`
        : "Next",
  icon: (s: State) =>
    s.clock.phase === "halloween"
      ? "moon"
      : s.winter.stage === "hub"
        ? "sun"
        : "next",
  cls: (s: State) =>
    s.clock.phase === "halloween" && s.winter.stage === "carve"
      ? "wo-hide"
      : s.winter.stage === "hub"
        ? ""
        : "sage",
  onTap: (api: Api) => {
    const s = api.s();
    if (!s) return;
    if (s.clock.phase === "halloween" && s.winter.stage === "carve") return;
    if (s.clock.phase === "winter" && s.winter.stage === "hub") {
      api.dispatch({ type: "winter/beginYear" });
      return;
    }
    api.dispatch({ type: "winter/next" });
    api.sound("open");
  },
});
