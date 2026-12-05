// The player's actions.
import type { State, ActionHandlers } from "../types.js";
import { WO, fail } from "./ctx.js";
import { current, entryOf } from "./lookups.js";
import { resolveLift, resolveWatch } from "./minigames.js";
import { advance } from "./steps.js";

// ------------------------------------------------------------ actions
export const inWeighoff = (s: State) =>
  s.clock.phase === "weighoff" &&
  s.weighoff.stage !== null &&
  s.weighoff.stage !== "done";
export const ACTIONS = {
  "weighoff/next": (s, _a, ctx) => {
    const st = current(s);
    if (!inWeighoff(s) || !st) return fail("not the weigh-off");
    if (st.k === "watch" && !st.done)
      return fail("Flash the light at the eyes first");
    if (st.k === "lift" && !st.done) {
      if (!st.auto) return fail("HEAVE first!");
      resolveLift(s, ctx, st, null);
    }
    advance(s, ctx);
    return { ok: true };
  },
  "weighoff/watch": (s, a, ctx) => {
    const st = current(s);
    if (!inWeighoff(s) || st?.k !== "watch") return fail("nothing out there");
    if (st.done) return fail("the night is over");
    return {
      ok: true,
      ...resolveWatch(s, ctx, st, new Set(a.hits.map((x) => x | 0))),
    };
  },
  "weighoff/heave": (s, a, ctx) => {
    const st = current(s);
    if (!inWeighoff(s) || st?.k !== "lift") return fail("nothing to lift");
    if (st.done) return fail("she is already on the scale");
    return { ok: true, ...resolveLift(s, ctx, st, a.beats) };
  },
  // from year 2, the rivals' weigh-ins can be skipped (never your own reveal)
  "weighoff/skipRivals": (s, _a, ctx) => {
    if (!inWeighoff(s)) return fail("not the weigh-off");
    if (s.clock.year < WO.rivalSkipFrom)
      return fail("watch them all this year");
    const skippable = () => {
      const st = current(s);
      return st?.k === "weigh" && !entryOf(s, st.id)?.you;
    };
    let n = 0;
    while (skippable() && n < 20) {
      advance(s, ctx);
      n++;
    }
    return { ok: true, skipped: n };
  },
} satisfies ActionHandlers;
