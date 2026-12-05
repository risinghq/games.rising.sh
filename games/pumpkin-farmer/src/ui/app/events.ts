// The out-events the sim drains each frame: the core look and sound for each kind, then the slices' registerEvent handlers.
import { REG } from "../registry.js";
import * as audio from "../audio.js";
import { T } from "../../sim/tuning.js";
import { isUiEvent } from "../types.js";
import type { UiEvent, UiEventOf } from "../types.js";
import { guard } from "./guard.js";
import { directTo } from "./director.js";
import { lastTouch, type App, type Parts } from "./state.js";

// toast look for catalogued events (slices may add their own ids here or style them in registerEvent handlers)
// (tracks add their own with registerEventStyle(id, { cls, ic }))
const EVENT_STYLE: Record<string, { cls?: string; ic?: string }> = {
  heat_wave: { cls: "heat", ic: "heat" },
  quarter_sun: { ic: "sun" },
  whale: { ic: "whale" },
};

export function createEvents(app: App, ui: Parts, save: () => boolean) {
  const { api, R } = app;
  const { hud, toasts, sheets } = ui;
  const ON = {
    toast: (ev: UiEventOf<"toast">) =>
      toasts.news(ev.text, ev.cls, ev.icon ?? "sparkle", {
        mine: ev.mine,
        ...(ev.key === undefined ? {} : { key: ev.key }),
      }),
    sound: (ev: UiEventOf<"sound">) => api.sound(ev.name, ev),
    alert(ev: UiEventOf<"alert">) {
      // only a threat buzzes and counts as "something urgent" (it is also the only kind that dropped the speed)
      if (ev.threat) {
        app.lastAlert = performance.now();
        audio.haptic(20);
      }
      if (ev.text)
        toasts.news(
          ev.text,
          ev.cls || "warn",
          ev.cls === "heat" ? "heat" : "alert",
          { mine: ev.mine },
        );
      api.sound(ev.kind === "creak" ? "creak" : "alert");
    },
    event(ev: UiEventOf<"event">) {
      const st = EVENT_STYLE[ev.id] || REG.eventStyles.get(ev.id) || {};
      if (ev.text && ev.cls !== "chain")
        ev.cls === "notable"
          ? toasts.notable(ev.text, { urgent: ev.urgent, mine: ev.mine, ...st })
          : toasts.news(ev.text, st.cls || "event", st.ic || "sparkle", {
              mine: ev.mine,
            });
      // glide toward a notable unless the player touched the screen in the last 2 s
      if (
        ev.cls === "notable" &&
        ev.x != null &&
        ev.z != null &&
        performance.now() - lastTouch(app) > T.ui.glide.touchedWithin * 1000
      )
        directTo(app, ev.x, ev.z);
    },
    cash: (ev: UiEventOf<"cash">) => hud.onCash(ev.delta),
    goal: (ev: UiEventOf<"goal">) => {
      if (ev.id && !ev.quiet) api.sound("goal");
    },
    goalDone: () => {
      hud.goalDone();
      api.sound("done");
      audio.haptic(15);
    },
    goalLapse: () => hud.goalLapse(),
    beat: (ev: UiEventOf<"beat">) => app.debug?.beat(ev.id),
    phase(ev: UiEventOf<"phase">) {
      save();
      if (ev.to === "grow" && ev.from === "winter") {
        toasts.notable(`Year ${app.game?.s.clock.year}. Spring on the farm.`, {
          urgent: true,
          ic: "patch",
        });
        api.home();
      }
      sheets.close();
    },
    dayEnd() {
      if (performance.now() - (app.savedAt || 0) > 5000) save();
    },
  };
  return function handle(ev: UiEvent) {
    if (ev.type !== "ui/idle") guard("R.fx", () => R.fx?.(ev));
    const run = <K extends UiEvent["type"]>(
      e: UiEventOf<K>,
      fn: (e: UiEventOf<K>) => void,
    ) => {
      guard(`event ${e.type}`, () => fn(e));
      for (const f of REG.events.get(e.type) || [])
        guard(`event ${e.type}`, () => f(e, api));
    };
    if (isUiEvent(ev, "toast")) run(ev, ON.toast);
    else if (isUiEvent(ev, "sound")) run(ev, ON.sound);
    else if (isUiEvent(ev, "alert")) run(ev, ON.alert);
    else if (isUiEvent(ev, "event")) run(ev, ON.event);
    else if (isUiEvent(ev, "cash")) run(ev, ON.cash);
    else if (isUiEvent(ev, "goal")) run(ev, ON.goal);
    else if (isUiEvent(ev, "goalDone")) run(ev, ON.goalDone);
    else if (isUiEvent(ev, "goalLapse")) run(ev, ON.goalLapse);
    else if (isUiEvent(ev, "beat")) run(ev, ON.beat);
    else if (isUiEvent(ev, "phase")) run(ev, ON.phase);
    else if (isUiEvent(ev, "dayEnd")) run(ev, ON.dayEnd);
    else
      for (const fn of REG.events.get(ev.type) || [])
        guard(`event ${ev.type}`, () => fn(ev, api));
  };
}
export type Handle = ReturnType<typeof createEvents>;
