// The UI root (architecture §5.1): wires the Game, the renderer and the UI. Each concern lives in its own module here:
// api (what slices call), screens, settings, events, save, flows (title / new farm / continue), loop (the frame).
export * from "../registry.js";
export { loadSettings } from "./store.js";
import { registerFab } from "../registry.js";
import { createHud } from "../hud.js";
import { createDock } from "../dock.js";
import { createSheets } from "../sheets.js";
import { createCards } from "../cards.js";
import { createDialog } from "../dialog.js";
import { createToasts } from "../toasts.js";
import { createPins } from "../pins.js";
import { createInput } from "../input.js";
import { createDebug } from "../debug.js";
import { createBanner } from "../banner.js";
import { createCaption } from "../caption.js";
import "../almanac.js";
// slice UIs register themselves on import (stubs until the slices land)
import "../patch/index.js";
import "../giant/index.js";
import "../season/index.js";
import "../weighoff/index.js";
import "../winter.js";
// the growing-year tracks' UIs (plan §6.0; stubs from the foundation until each track lands)
import "../mischief.js";
import "../shelf.js";
import "../crawl.js";
import "../firsts.js";
import "../pokes.js";
import "../road.js";
import "../hands.js";
import "../hands-bugs.js";
import { T } from "../../sim/tuning.js";
import type { State } from "../../sim/types.js";
import type { Renderer } from "../../render/types.js";
import type { Settings } from "../../sim/settings.js";
import { createApi } from "./api.js";
import { createScreens } from "./screens.js";
import { createSettings } from "./settings.js";
import { followGoal } from "./goal.js";
import { createEvents } from "./events.js";
import { createSave } from "./save.js";
import { createFlows } from "./flows.js";
import { createLoop } from "./loop.js";
import { loadSettings } from "./store.js";
import {
  lastTouch,
  type App,
  type AppParams,
  type AppState,
  type Parts,
} from "./state.js";

// The foundation's fallback FAB: steps through the beat-driven phases until the weigh-off and winter slices
// register their own (higher priority) modes.
registerFab({
  id: "continue",
  priority: -100,
  cls: () => "sage",
  icon: () => "next",
  when: (s: State) =>
    s.clock.phase === "weighoff" ||
    s.clock.phase === "halloween" ||
    s.clock.phase === "winter",
  label: (s: State) =>
    s.clock.phase === "winter" ? `Year ${s.clock.year + 1}` : "Next",
  onTap: (api) => {
    const p = api.s()?.clock.phase;
    api.dispatch({
      type:
        p === "weighoff"
          ? "weighoff/next"
          : p === "halloween"
            ? "winter/next"
            : "winter/beginYear",
    });
  },
});

export function createApp({
  R,
  settings = loadSettings(),
  params = {},
}: {
  R: Renderer;
  settings?: Settings;
  params?: AppParams;
}) {
  const state: AppState = {
    R,
    settings,
    params,
    game: null,
    preview: null,
    mode: "boot",
    touchedAt: -1e9,
    lastInput: performance.now(),
    lastAlert: -1e9,
  };
  // The parts need the api and the api reaches the parts, so the parts are built into this object right after it.
  const ui = {} as Parts;
  const api = createApi(state, ui, {
    openScreen: (id) => screens.open(id),
    closeScreen: () => screens.close(),
    followGoal: (g) => followGoal(api, ui, g),
    setSetting: (k, v) => setting.set(k, v),
    saveAndQuit: () => flows.saveAndQuit(),
    save: () => save(),
    screenOpen: () => !!screens.current,
  });
  const app: App = Object.assign(state, { api });

  ui.hud = createHud(api);
  ui.dock = createDock(api);
  ui.sheets = createSheets(api);
  ui.cards = createCards(api);
  // news waits while an intro is being read (it holds the clock; the morning's other news comes after, one at a time)
  // (and while a banner is up: the morning's news comes after the good news)
  ui.dialog = createDialog(api);
  ui.toasts = createToasts(api, {
    hold: () => !!app.game?.s.story.dialog[0]?.pause || !!ui.banner.showing,
  });
  ui.pins = createPins(api);
  ui.banner = createBanner(api, {
    touchedRecently: () =>
      performance.now() - lastTouch(app) < T.ui.glide.touchedWithin * 1000,
  });
  ui.caption = createCaption(api);
  createInput(api, ui.dock);
  if (params.debug) app.debug = createDebug(api);

  const screens = createScreens(app, api);
  const setting = createSettings(app, ui);
  const save = createSave(app, ui);
  const flows = createFlows(app, ui, screens, save);
  const handle = createEvents(app, ui, save);

  Object.assign(app, {
    ...ui,
    ...flows,
    save,
    start: createLoop(app, ui, screens, handle, save),
  });
  return app;
}
