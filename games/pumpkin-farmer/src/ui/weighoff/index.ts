// The weigh-off cinematic (design §8, §12): a full-screen overlay with the HUD hidden, one panel per beat above the dock,
// a leaderboard ribbon across the top and the FAB as Continue. It plays the minigames (Night Watch, HEAVE) and reports
// their results as actions, and it times every reveal (the sim has already decided everything; the UI decides only when
// you see it). Your own reveal is never skippable (~22 s). Rival weigh-ins auto-play (5-8 s) and can be skipped from
// year 2. The scale's 3D readout mirrors the DOM digits (R.fx weighoff/readout).
//
// This file owns the screen: it builds the overlay, picks the beat for the current step and hands it the frame.
import "./weighoff.css";
import { el } from "../dom.js";
import { registerScreen, registerFab, registerEvent } from "../registry.js";
import { current } from "../../sim/weighoff.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { WeighoffStep } from "../../sim/state.js";
import { UI, type BeatBuilder, type WoBeat } from "./ctx.js";
import {
  mountBoard,
  resetBoardForYear,
  seedBoard,
  syncBoard,
} from "./board.js";
import { forgetInset, layout } from "./layout.js";
import { eve, watch } from "./beats/overnight.js";
import { dawn, arrive, welcome } from "./beats/morning.js";
import { lift } from "./beats/lift.js";
import { inspect } from "./beats/inspect.js";
import { pretty } from "./beats/pretty.js";
import { weigh } from "./beats/weigh.js";
import { results } from "./beats/results.js";

const BEATS: Partial<Record<WeighoffStep["k"], BeatBuilder>> = {
  eve,
  watch,
  dawn,
  arrive,
  welcome,
  lift,
  inspect,
  pretty,
  weigh,
  results,
};

let beat: WoBeat | null = null,
  stepKey = "";
const fab = () => beat?.fab?.() ?? null;

registerScreen("weighoff", {
  auto: (s: State) =>
    s.clock.phase === "weighoff" &&
    !!s.weighoff?.steps?.length &&
    s.weighoff.stage !== "done",
  build(node, _s, api) {
    UI.api = api;
    UI.node = node;
    beat = null;
    stepKey = "";
    forgetInset();
    node.classList.add("wo");
    UI.panel = el("div.wo-panel.card");
    UI.panel.hidden = true;
    UI.layer = el("div.wo-layer");
    node.append(UI.layer, mountBoard(), UI.panel);
    document.body.classList.add("wo-cine");
  },
  update(_node, s: State) {
    const wo = s.weighoff,
      st = current(s);
    if (!st) return;
    resetBoardForYear(wo.year);
    const key = `${wo.year}|${wo.i}`;
    if (key !== stepKey) {
      seedBoard(s);
      beat?.exit?.();
      stepKey = key;
      beat = BEATS[st.k]?.(s, st) || null;
    }
    beat?.frame?.(s);
    // no Continue right now (someone is talking, or a minigame has your thumb): the dock steps aside too
    document.body.classList.toggle(
      "wo-nofab",
      !(fab() && !s.story.dialog.length),
    );
    syncBoard(s);
    layout();
  },
  onClose() {
    beat?.exit?.();
    beat = null;
    stepKey = "";
    document.body.classList.remove("wo-cine", "wo-results", "wo-nofab");
    UI.api?.R?.cam?.setInset?.(0, 0, 0);
  },
});

// The FAB is Continue (or Sleep / Watch / Start); it hides while somebody is talking or a minigame wants your thumb.
registerFab({
  id: "weighoff",
  priority: 40,
  when: (s: State) => s.clock.phase === "weighoff",
  label: (s: State) =>
    fab() && !s.story.dialog.length ? (fab()?.label ?? "") : "",
  icon: () => fab()?.icon || "next",
  cls: (s: State) => (fab() && !s.story.dialog.length ? "sage" : "wo-hide"),
  onTap: (api: Api) => {
    const f = fab();
    if (f && !api.s()?.story.dialog.length) {
      f.onTap();
      api.haptic(10);
    }
  },
});

registerEvent("weighoff/stage", (_ev, api) => {
  UI.api = api;
});
