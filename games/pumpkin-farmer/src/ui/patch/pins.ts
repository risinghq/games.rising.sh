// World pins, at most 12 on screen (the bug pins are the hunt's: ui/hands-bugs.ts).
import { registerPin } from "../registry.js";
import { rowZ, SWARM_SPOTS, VINE_SPOTS } from "../../sim/layout.js";
import { isActive, getActive } from "../../sim/events.js";
import { own } from "../../sim/util.js";
import * as P from "../../sim/patch.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { TP, live } from "./shared.js";
import { plinks } from "./juice.js";
import { collectHoney } from "./acts.js";

const SHINY_PINS = 3;

for (let r = 0; r < TP.rows; r++) {
  registerPin({
    id: `mildew-${r}`,
    icon: "drop",
    label: `Mildew on row ${r + 1}: milk spray`,
    when: (s: State) =>
      s.clock.phase === "grow" &&
      !!s.unlocks.mildew &&
      (s.patch.rows[r]?.mildew ?? 0) >= TP.mildew.start &&
      !((s.patch.rows[r]?.bugs ?? 0) > 0),
    pos: () => ({ x: P.bugSpot(r) + 2.4, y: 0.7, z: rowZ(r) }),
    onTap: (api: Api) => api.openSheet("row", r),
  });
}

// [B] the jar pin: the lesson's, then (years 2+) at most once a week; in year 1 Gran shelves the week's jars herself (R4)
registerPin({
  id: "honey",
  icon: "hives",
  label: "Collect honey",
  urgent: (s: State) => s.story.goal?.id === "honey",
  when: (s: State) =>
    live(s) && (s.unlocks.hives || s.clock.year > 1) && P.honeyPinDue(s),
  pos: () => ({ x: -4.8, y: 1.7, z: -16.2 }),
  onTap: collectHoney,
});

registerPin({
  id: "swarm",
  icon: "hives",
  label: "Catch the swarm!",
  urgent: () => true,
  when: (s) => isActive(s, "swarm"),
  pos: (s) => {
    const a = getActive(s, "swarm"),
      sp = own(SWARM_SPOTS, a?.data?.spot ?? "");
    return { x: a?.x ?? 0, y: (sp?.y ?? 1) + 0.6, z: a?.z ?? 0 };
  },
  onTap: (api: Api) => {
    if (api.dispatch({ type: "events/tap", id: "swarm" }).ok) {
      plinks(api, 5, 1.2);
      api.haptic(20);
    }
  },
});

const fieldShiny = (s: State | null, k: number) =>
  s?.patch.shinies.filter((x) => x.state === "field" && x.row != null)[k];
for (let k = 0; k < SHINY_PINS; k++) {
  registerPin({
    id: `shiny-${k}`,
    icon: "sparkle",
    label: "A shiny pumpkin! Tap it",
    urgent: () => true,
    when: (s) => !!fieldShiny(s, k),
    pos: (s) => {
      const r = fieldShiny(s, k)?.row ?? 0;
      return { x: P.bugSpot(r) - 2, y: 0.9, z: rowZ(r) };
    },
    onTap: (api: Api) => {
      const sh = fieldShiny(api.s(), k);
      if (sh) {
        api.sound("ching", { pitch: 1.5 });
        api.haptic(16);
        api.dispatch({ type: "patch/shinyTap", id: sh.id });
      }
    },
  });
}

registerPin({
  id: "volunteer",
  icon: "pumpkin",
  label: "Harvest the volunteer pumpkin",
  when: (s: State) => s.patch.volunteer?.state === "ripe" && live(s),
  pos: (s: State) => {
    const sp = own(VINE_SPOTS, s.patch.volunteer?.spot ?? "") ?? {
      x: 0,
      y: 0,
      z: 0,
    };
    return { x: sp.x, y: sp.y + 0.8, z: sp.z };
  },
  onTap: (api: Api) => {
    if (api.dispatch({ type: "patch/volunteer" }).ok) {
      plinks(api, 3, 1);
      api.haptic(14);
    }
  },
});
