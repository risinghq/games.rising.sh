// The Care tab's controls once she has them: the water dial, the shade sail and kelp. Each is a title, a 56 px segmented
// control and a 14 px line under it saying what the picked option does (giant.consequence, computed from T).
import { el, icon } from "../dom.js";
import { has } from "../../sim/economy.js";
import { plants, consequence, dialOpen } from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { GT, set } from "./state.js";
import { seg, row, toggle } from "./kit.js";
import type { Add, SegItem } from "./kit.js";

const CONTROL_OF: Record<string, string> = {
  regime: "dial",
  shade: "shade",
  feed: "feed",
};
/** The control that matters now first (the goal's, the sail on a heat day, the dial while she creaks), then the newest. */
export function controlOrder(s: State) {
  const goal = own(CONTROL_OF, s.story.goal?.target?.control ?? ""),
    heat = s.weather.heat || s.weather.forecast?.[0]?.heat;
  const urgent = [
    goal,
    heat && s.unlocks.shade ? "shade" : null,
    plants(s).some((p) => p.creaking) ? "dial" : null,
  ].filter((x): x is string => !!x);
  return [...new Set([...urgent, "dial", "shade", "feed"])];
}

/** One control's spec: a title, a segmented control and the line for the picked option. */
interface ControlSpec {
  id: string;
  title: string;
  ic: string;
  items: SegItem[];
  pick: (k: string) => void;
  cur: (s: State) => string;
  line: (s: State, k: string) => string;
  extra?: { node: HTMLElement | null; sync?: (s: State) => void } | null;
}
function control(
  add: Add,
  { id, title, ic, items, pick, cur, line: lineOf, extra }: ControlSpec,
) {
  const segc = seg(
      items.map(([k, t]) => [k, t]),
      pick,
      null,
    ),
    lineEl = el("div.giant-why"),
    head = el("div.eyebrow", { html: `${icon(ic, "s")}${title}` });
  const box = el(
    "div.section.giant-control",
    { data: { control: id } },
    head,
    segc.el,
    lineEl,
    extra?.node || null,
  );
  add(box, (s: State) => {
    const c = cur(s);
    segc.sync(c);
    set(lineEl, lineOf(s, c));
    extra?.sync?.(s);
  });
  return box;
}

export const CONTROLS: Record<
  string,
  { on: (s: State) => boolean; build: (s: State, api: Api, add: Add) => void }
> = {
  // the water dial: Ease / Normal / Push (year 1 from the creak lesson, years 2+ from Moving Day)
  dial: {
    on: (s: State) => dialOpen(s),
    build(_s: State, api: Api, add: Add) {
      const N = CL.dial.names;
      control(add, {
        id: "regime",
        title: CL.dial.title,
        ic: "drop",
        items: [
          ["light", N.light],
          ["normal", N.normal],
          ["heavy", N.heavy],
        ],
        pick: (k) => {
          if (k === "light" || k === "normal" || k === "heavy")
            api.dispatch({ type: "giant/regime", regime: k });
        },
        cur: (s: State) => s.giant.regime,
        line: (s: State, k: string) => consequence(s, "dial", k),
      });
    },
  },
  // the shade sail: Down / Up, and Hal's heat call when there is one
  shade: {
    on: (s: State) => !!s.unlocks.shade,
    build(s: State, api: Api, add: Add) {
      const motorOwned = has(s, "shadeMotor");
      const m = motorOwned
        ? toggle(
            s.giant.motor,
            () =>
              api.dispatch({ type: "giant/motor", on: !api.s()?.giant.motor }),
            "Shade motor",
          )
        : null;
      const extra = motorOwned
        ? {
            node: row(
              "Shade motor",
              el("div.desc", {
                text: "Raises it when Hal calls heat. Hal is right most days.",
              }),
              m,
            ),
            sync: (s: State) => {
              m?.classList.toggle("on", !!s.giant.motor);
            },
          }
        : null;
      const box = control(add, {
        id: "shade",
        title: "Shade sail",
        ic: "sun",
        items: [
          ["off", "Down"],
          ["on", "Up"],
        ],
        extra,
        pick: (k: string) =>
          api.dispatch({ type: "giant/shade", on: k === "on" }),
        cur: (s: State) => (s.giant.shade ? "on" : "off"),
        line: (s: State, k: string) =>
          s.weather.heat
            ? CL.shade.heat
            : s.weather.forecast?.[0]?.heat && !s.giant.shade
              ? CL.shade.heatTomorrow
              : consequence(s, "shade", k),
      });
      box.classList.add("giant-shade");
    },
  },
  // kelp tea (years 2+: fish and both): what it costs to the weigh-off, and what it buys
  feed: {
    on: (s: State) => !!s.unlocks.feed,
    build(s: State, api: Api, add: Add) {
      const items: [string, string][] = [
        ["none", "None"],
        ["kelp", "Kelp"],
      ];
      if (s.unlocks.fish && s.clock.year >= (GT.feed.fish.fromYear ?? 1))
        items.push(["fish", "Fish"], ["both", "Both"]);
      const free = el("span.chip.giant-free");
      const box = control(add, {
        id: "feed",
        title: "Feed",
        ic: "sparkle",
        items,
        pick: (k) => {
          if (k === "none" || k === "kelp" || k === "fish" || k === "both")
            api.dispatch({ type: "giant/feed", feed: k });
        },
        cur: (s: State) => s.giant.feed,
        line: (s: State, k: string) =>
          k === "none" || k === "kelp"
            ? consequence(s, "feed", k)
            : `$${own(GT.feed, k)?.cost} a day`,
        extra: {
          node: null,
          sync: (s: State) => {
            free.hidden = !(s.giant.kelpFree > 0);
            set(
              free,
              `Free kelp · ${s.giant.kelpFree} day${s.giant.kelpFree === 1 ? "" : "s"}`,
            );
          },
        },
      });
      box.querySelector(".eyebrow")?.append(free);
    },
  },
};
