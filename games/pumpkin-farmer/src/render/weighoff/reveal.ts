import { T } from "../../sim/tuning.js";
import type { Kit, FxEvent } from "../types.js";
import type { Shot } from "./shots.js";

/** The sky's answer to the weigh-in: Marlene thickens the fog, then the sun breaks through (heavy) or the fog rolls in (light). */
export function createReveal(
  K: Kit,
  shot: Shot,
  cheer: (seconds: number) => void,
) {
  let active = false;
  const fog = (x: number) => K.sky.setFogOverride(x);

  function clear() {
    if (!active) return;
    K.sky.override(null);
    fog(0);
    active = false;
  }

  function lock(ev: Extract<FxEvent, { type: "weighoff/reveal" }>) {
    if (ev.exhibition) fog(0.35);
    else if (ev.heavy) {
      K.sky.override("golden");
      fog(-0.25);
      cheer(1.6);
    } else if (ev.light) fog(0.45);
    else fog(0);
  }

  return {
    phase(ev: Extract<FxEvent, { type: "weighoff/reveal" }>) {
      active = true;
      if (ev.phase === "read") {
        K.sky.override(null);
        fog(T.weather.revealThicken);
        shot("weigh", 1600);
      }
      if (ev.phase === "lock") lock(ev);
      if (ev.phase === "done") {
        K.sky.override(null);
        fog(0);
        active = false;
      }
    },
    /** Leaving the weigh step ends any reveal still running. */
    settle(k: string) {
      if (active && k !== "weigh") clear();
    },
    clear,
  };
}
