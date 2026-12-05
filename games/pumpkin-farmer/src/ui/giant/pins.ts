// The Start FAB and the pins over her: creak, thirsty, start, and the kelp on the beach.
// ([C] no Measure FAB while her sheet is open: the tape is the sticky bar at the sheet's top, so a tap at its edge never measures)
import { registerFab, registerPin } from "../registry.js";
import { PLACES } from "../../sim/layout.js";
import { isActive } from "../../sim/events.js";
import { plants, alive } from "../../sim/giant.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { GT, GX, GZ, growing } from "./state.js";
import { openGiant } from "./station.js";

// [C] the seed starts with the tin's three plain taps on her sheet (rulings R0): the thumb button opens it there
registerFab({
  id: "giant-start",
  priority: 30,
  icon: () => "giant",
  label: () => "Start seed",
  when: (s: State) =>
    s.clock.phase === "grow" && !!s.unlocks.giant && s.giant.stage === "tin",
  onTap: (api: Api) => openGiant(api, { tab: "care" }),
});

const gy = (s: State) =>
  1.2 + 2.4 * Math.cbrt(Math.max(4, s.giant.wc) / 1400) * 1.1;
registerPin({
  id: "giant-creak",
  icon: "alert",
  label: "She's creaking. Tap to look",
  urgent: () => true,
  when: (s) => growing(s) && plants(s).some((p) => p.creaking && alive(p)),
  pos: (s) => ({ x: GX, y: gy(s), z: GZ }),
  onTap: (api: Api) => openGiant(api, { tab: "care" }),
});
registerPin({
  id: "giant-thirsty",
  icon: "drop",
  label: "She is thirsty. Tap to water",
  when: (s: State) =>
    growing(s) &&
    !s.giant.creaking &&
    alive(s.giant) &&
    s.giant.m < GT.thirsty[0],
  pos: (s) => ({ x: GX + 0.8, y: gy(s), z: GZ }),
  onTap: (api: Api) => openGiant(api, { tab: "care" }),
});
registerPin({
  id: "giant-start",
  icon: "giant",
  label: "Start Grandpa's seed",
  when: (s: State) =>
    s.clock.phase === "grow" &&
    !!s.unlocks.giant &&
    s.giant.stage === "tin" &&
    !s.story.dialog.length,
  pos: () => ({ x: GX, y: 1.2, z: GZ }),
  onTap: (api: Api) => openGiant(api),
});
registerPin({
  id: "kelp",
  icon: "sparkle",
  label: "Kelp on the beach! Tap to gather it",
  urgent: () => true,
  when: (s) => isActive(s, "kelp"),
  pos: () => ({ x: PLACES.kelp.x, y: 0.4, z: PLACES.kelp.z }),
  onTap: (api: Api) => api.dispatch({ type: "events/tap", id: "kelp" }),
});
