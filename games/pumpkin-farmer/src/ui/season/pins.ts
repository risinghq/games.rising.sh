// Pins on the crowd's troubles (stray wagons, the lost joey, Pamela, the runaway pumpkin and friends), drawn with SVGs of
// our own. pins.js draws an icon by name; ours get their own SVG and a data-target so the Next-up chip can point at them.
import { REG } from "../registry.js";
import { getActive, isActive } from "../../sim/events.js";
import { weekendNow } from "../../sim/season.js";
import type { State } from "../../sim/types.js";
import type { Api, PinDef } from "../types.js";
import type { Family } from "../../sim/state.js";
import { COL, unlocked } from "./ctx.js";
import { askers, openAsk, placeAsk } from "./ask.js";
import { chase, catchRunaway } from "./taps.js";

const SVG = {
  wagon:
    '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.5h13l-1.2 5.5H4.7z"/><path d="M16.5 10.5l4-3"/><circle cx="7" cy="17.8" r="1.8"/><circle cx="13.5" cy="17.8" r="1.8"/></svg>',
  goat: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5c-1.5-1-3-1-4 0M16 5c1.5-1 3-1 4 0"/><path d="M7 7.5c0-1.5 2.2-3 5-3s5 1.5 5 3v4.5c0 3-2.2 6-5 6s-5-3-5-6z"/><path d="M10 18.5l.5 2.5h3l.5-2.5"/><circle cx="9.7" cy="10.3" r="0.9" fill="currentColor"/><circle cx="14.3" cy="10.3" r="0.9" fill="currentColor"/></svg>',
  joey: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="7" r="2.6"/><circle cx="17" cy="7" r="2.6"/><path d="M5.5 12c0-3 3-5 6.5-5s6.5 2 6.5 5-2.5 7-6.5 8C8 19 5.5 15 5.5 12z"/><circle cx="9.6" cy="12" r="0.9" fill="currentColor"/><circle cx="14.4" cy="12" r="0.9" fill="currentColor"/><path d="M11 15.5h2"/></svg>',
  ask: (v: string | number | undefined) =>
    `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8.6 8.4a3.4 3.4 0 1 1 4.8 3.1c-.9.4-1.4 1.2-1.4 2.1v.6"/><path d="M12 18.2v.3"/></svg><span class="season-askdot" style="background:${COL[String(v ?? "")] || "var(--line)"}"></span>`,
};
const famPos = (
  f: Family,
  y = 2.3,
): { x: number; y: number; z: number } | null =>
  f ? { x: f.x, y, z: f.z } : null;
const pinDefs: PinDef[] = [];
const PLACES_GIANT = { x: -12.4, z: 9 };
const pin = (def: PinDef) => {
  pinDefs.push(def);
  REG.pins.push(def);
};
for (let k = 0; k < 5; k++) {
  pin({
    id: `want-${k}`,
    icon: "",
    svg: (s: State) => SVG.ask(askers(s)[k]?.bubble?.v ?? undefined),
    label: `They can't find what they want (${k + 1})`,
    urgent: () => true,
    when: (s: State) => weekendNow(s) && !!askers(s)[k],
    pos: (s: State) => {
      const f = askers(s)[k];
      return f ? famPos(f) : null;
    },
    onTap: (api: Api) => {
      const s = api.s();
      const f = s ? askers(s)[k] : undefined;
      if (f) openAsk(api, f.id);
    },
  });
}
for (let k = 0; k < 3; k++) {
  pin({
    id: `stray-${k}`,
    icon: "",
    svg: () => SVG.wagon,
    label: `Fetch the stray wagon (${k + 1})`,
    urgent: (s: State) => s.season.wagons.free === 0,
    when: (s: State) =>
      weekendNow(s) && unlocked(s, "wagons") && !!s.season.wagons.strays[k],
    pos: (s: State) => {
      const w = s.season.wagons.strays[k];
      return w ? { x: w.x, y: 0.9, z: w.z } : null;
    },
    onTap: (api: Api) => {
      const w = api.s()?.season.wagons.strays[k];
      if (
        w &&
        api.dispatch({ type: "season/stray", id: w.id ?? "", quiet: true }).ok
      ) {
        api.haptic(10);
        api.sound("pop");
      }
    },
  });
}
const joeyPin = (s: State) => {
  const a = getActive(s, "lost_joey");
  return a && typeof a.data?.bark === "number" && s.clock.minute >= a.data.bark
    ? a
    : null;
};
pin({
  id: "lost_joey",
  icon: "",
  svg: () => SVG.joey,
  label: "Find the joey!",
  urgent: () => true,
  when: (s: State) => weekendNow(s) && !!joeyPin(s),
  pos: (s: State) => {
    const a = joeyPin(s);
    return a && a.x != null && a.z != null ? { x: a.x, y: 1.1, z: a.z } : null;
  },
  onTap: (api: Api) => chase(api, "lost_joey"),
});
pin({
  id: "goat",
  icon: "",
  svg: () => SVG.goat,
  label: "Shoo Pamela (she dodges)",
  urgent: () => true,
  when: (s: State) => weekendNow(s) && !!s.season.goat,
  pos: (s: State) =>
    s.season.goat ? { x: s.season.goat.x, y: 1.4, z: s.season.goat.z } : null,
  onTap: (api: Api) => chase(api, "goat"),
});
pin({
  id: "runaway",
  icon: "pumpkin",
  label: "Runaway pumpkin! Tap: Biscuit fetches it",
  urgent: () => true,
  when: (s: State) => weekendNow(s) && !!s.season.runaway,
  pos: (s: State) =>
    s.season.runaway ? { x: s.season.runaway.x, y: 0.9, z: -3.9 } : null,
  onTap: catchRunaway,
});
pin({
  id: "toddler",
  icon: "giant",
  label: "A toddler wants a photo with your giant: run over and pose",
  urgent: () => true,
  when: (s: State) => weekendNow(s) && isActive(s, "toddler_giant"),
  pos: () => ({ x: PLACES_GIANT.x, y: 2.4, z: PLACES_GIANT.z }),
  onTap: (api: Api) => chase(api, "toddler_giant"),
});
pin({
  id: "proposal",
  icon: "sparkle",
  label: "A proposal in the patch: give them the row",
  urgent: () => true,
  when: (s: State) => weekendNow(s) && isActive(s, "proposal"),
  pos: (s: State) => {
    const a = getActive(s, "proposal");
    return a && a.x != null && a.z != null ? { x: a.x, y: 1.8, z: a.z } : null;
  },
  onTap: (api: Api) => chase(api, "proposal"),
});
pin({
  id: "dez",
  icon: "stand",
  label: "Dez is 'on break' in the hay fort: fetch him",
  when: (s: State) => weekendNow(s) && isActive(s, "dez_wanders"),
  pos: () => ({ x: -8.2, y: 1.9, z: -11.6 }),
  onTap: (api: Api) => chase(api, "dez_wanders"),
});
// pins.js draws an icon by name; ours get their own SVG and a data-target so the Next-up chip can point at them
function paintPins(s: State) {
  for (const def of pinDefs) {
    const n = def.label
      ? document.querySelector(
          `#pins .pin[aria-label="${CSS.escape(def.label)}"]`,
        )
      : null;
    if (!(n instanceof HTMLElement)) continue;
    n.dataset.target = `pin:${def.id}`;
    n.classList.add("season-pin");
    if (!def.svg) continue;
    const svg = def.svg(s);
    if (svg && n.dataset.svg !== svg) {
      n.dataset.svg = svg;
      n.innerHTML = svg + '<span class="arrow"></span>';
    }
  }
}

// ------------------------------------------------------------ per-frame upkeep (rides on the pins' frame sync)
REG.pins.unshift({
  id: "season-frame",
  icon: "",
  onTap: () => {},
  when: (s) => {
    try {
      placeAsk();
      if (weekendNow(s)) paintPins(s);
    } catch {
      /* cosmetic */
    }
    return false;
  },
  pos: () => ({ x: 0, z: 0 }),
});
