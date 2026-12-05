// Onboarding beats (design §3 #24, #25; Y2 Night Watch).
import { LINES } from "../story.js";
import * as giant from "../giant.js";
import type { SimModule } from "../types.js";
import { L } from "./ctx.js";
import { current } from "./lookups.js";

// ------------------------------------------------------------ onboarding beats (design §3 #24, #25; Y2 Night Watch)
export const BEATS: NonNullable<SimModule["beats"]> = [
  {
    id: "weighoff.eve",
    year: 1,
    order: 24,
    when: (s) => s.clock.phase === "weighoff" && s.weighoff.stage === "eve",
    run(_s, ctx) {
      ctx.say("moss", [LINES.moss.eve]);
    },
  },
  {
    id: "weighoff.day",
    year: 1,
    order: 25,
    when: (s) => s.clock.phase === "weighoff" && current(s)?.k === "welcome",
    run(s, ctx) {
      ctx.unlock("weighoff");
      ctx.say("mayor", [LINES.mayor.weighoff]);
      ctx.say(
        "weighmaster",
        [LINES.weighmaster.intro],
        giant.enterable(s).length ? { goal: { id: "heave" } } : {},
      );
    },
  },
  {
    id: "weighoff.watch",
    years: [2, 999],
    order: 60,
    when: (s) => s.clock.phase === "weighoff" && current(s)?.k === "watch",
    run(_s, ctx) {
      ctx.say("moss", L.watch.intro, {
        goal: { id: "watch", text: L.watch.goal },
      });
    },
  },
];
