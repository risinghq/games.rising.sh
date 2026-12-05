// The Giant sheet: three tabs (Care · Notebook · Rituals), rebuilt when its layout key changes and synced otherwise.
import { el } from "../dom.js";
import { registerSheet } from "../registry.js";
import { T } from "../../sim/tuning.js";
import { has } from "../../sim/economy.js";
import { label as dateLabel, dayOf } from "../../sim/calendar.js";
import { hasFruit, dialOpen } from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { UI, FEED_NAMES, plot } from "./state.js";
import { seg } from "./kit.js";
import { careTab } from "./care.js";
import { notebookTab } from "./notebook.js";
import { ritualsTab } from "./rituals.js";
import { controlOrder } from "./controls.js";
import { talkClose } from "./talk.js";

const TABS: [string, string][] = [
  ["care", "Care"],
  ["notebook", "Notebook"],
  ["rituals", "Rituals"],
];

/** Everything that changes which nodes the open tab holds. */
function layoutKey(s: State) {
  const p = plot(s);
  return [
    UI.tab,
    UI.plot,
    p.stage === "tin",
    p.transplantDay != null,
    s.unlocks.feed,
    s.unlocks.fish,
    s.unlocks.shade,
    s.unlocks.measure,
    s.unlocks.rituals,
    s.unlocks.rotate,
    !!s.giant.plot2,
    has(s, "shadeMotor"),
    s.clock.year,
    dialOpen(s),
    hasFruit(p),
    s.story.beats["giant.creak"] !== undefined,
    controlOrder(s).join(),
  ].join("|");
}

function render(body: HTMLElement, s: State, api: Api) {
  const st = UI.st ?? (UI.st = {});
  body.innerHTML = "";
  const lockedRituals = !s.unlocks.rituals && s.clock.year === 1;
  const tabs = seg(
    TABS.map(([id, t]) => [
      id,
      id === "rituals" && lockedRituals
        ? `${t} · ${dateLabel(dayOf(T.story.y1.rituals))}`
        : t,
    ]),
    (id: string) => {
      UI.tab = id;
      api.sound("tick");
      const st = api.s();
      if (st) render(body, st, api);
    },
  );
  tabs.el.classList.add("giant-tabs");
  const content = el("div.giant-tab");
  body.append(tabs.el, content);
  const parts =
    UI.tab === "notebook"
      ? notebookTab(s)
      : UI.tab === "rituals"
        ? ritualsTab(s, api)
        : careTab(s, api);
  for (const p of parts) content.append(p.node);
  st.parts = parts;
  st.tabs = tabs;
  st.key = layoutKey(s);
  st.body = body;
  sync(body, s);
}
UI.render = render;

function sync(body: HTMLElement, s: State) {
  const st = UI.st;
  st?.tabs?.sync(UI.tab);
  for (const p of st?.parts ?? []) p.sync?.(s);
  // the Next-up goal pulses the one control it teaches
  const c =
    s.story.goal?.target?.kind === "station" &&
    s.story.goal.target.id === "giant"
      ? s.story.goal.target.control
      : null;
  body
    .querySelectorAll<HTMLElement>("[data-control]")
    .forEach((n) => n.classList.toggle("pulse", n.dataset.control === c));
  st?.tabs?.el
    .querySelector('[data-id="rituals"]')
    ?.classList.toggle("pulse", c === "talk" && UI.tab !== "rituals");
}

function goalTab(s: State) {
  const c = s.story.goal?.target?.control;
  return c === "talk" ? "rituals" : c ? "care" : null;
}

registerSheet("giant", {
  eyebrow: (s: State) => {
    const p = plot(s);
    if (p.transplantDay == null)
      return p.stage === "tin"
        ? "Grandpa's corner"
        : "Indoors, on the heat mat";
    // [C] plain words: the water dial's name only once she has one (year 1: the creak lesson)
    const water = dialOpen(s)
      ? `${own(CL.dial.names, s.giant.regime)} water`
      : "Her corner";
    if (!hasFruit(p))
      return `${water}${s.unlocks.feed ? ` · ${s.giant.feed === "none" ? "no feed" : (own(FEED_NAMES, s.giant.feed) ?? s.giant.feed).toLowerCase()}` : ""}`;
    return `Day ${s.clock.day - p.setDay} · ${water}${s.giant.shade ? " · sail up" : ""}`;
  },
  title: (s: State) =>
    plot(s).name || (hasFruit(plot(s)) ? "Your giant" : plot(s).seed.short),
  build(
    body: HTMLElement,
    s: State,
    arg: { tab?: string } | undefined,
    api: Api,
  ) {
    UI.open = true;
    UI.api = api;
    UI.st = {};
    body.closest("#sheet")?.classList.add("giant"); // [C] a little taller than 46vh: her controls fit (css/giant.css)
    if (arg?.tab) UI.tab = arg.tab;
    else UI.tab = goalTab(s) || UI.tab;
    if (!s.giant.plot2) UI.plot = 1;
    render(body, s, api);
    requestAnimationFrame(() => api.R?.cam?.frame?.("giant")); // the camera itself honours reduce motion
  },
  update(
    body: HTMLElement,
    s: State,
    _arg: { tab?: string } | undefined,
    api: Api,
  ) {
    if (!UI.st?.parts) return;
    const want = goalTab(s);
    if (want && want !== UI.tab && UI.lastGoal !== s.story.goal?.id) {
      UI.tab = want;
    }
    UI.lastGoal = s.story.goal?.id;
    if (layoutKey(s) !== UI.st.key) render(body, s, api);
    else sync(body, s);
  },
  onClose() {
    UI.open = false;
    talkClose();
    document.querySelector("#sheet")?.classList.remove("giant");
  },
});
