// The frame loop: game.tickReal(dt x uiSpeedMul) -> drain events -> R.fx / UI handlers -> R.sync -> UI sync.
import * as audio from "../audio.js";
import { clockMul } from "../clock.js";
import { T } from "../../sim/tuning.js";
import { makeCtx } from "../../sim/game.js";
import { quiet } from "../../sim/story.js";
import type { State } from "../../sim/types.js";
import type { UiEvent } from "../types.js";
import { guard } from "./guard.js";
import { directorReturn } from "./director.js";
import { createIdle } from "./idle.js";
import type { Screens } from "./screens.js";
import type { App, Parts } from "./state.js";

export function createLoop(
  app: App,
  ui: Parts,
  screens: Screens,
  handle: (ev: UiEvent) => void,
  save: () => boolean,
) {
  const { api, R, settings } = app;
  const idleNudge = createIdle(app, ui, handle);
  let last = performance.now(),
    quietAt = -1e9,
    quietNow = false,
    mulShown = 1;

  // The clock's multiplier (clock.js): 0 while a planning sheet is open (the Table), 0.5 on an October weekend with a sheet
  // open, 2 on a quiet growing day when "Hurry quiet days" is on (quiet() is checked a few times a second, not every frame).
  function uiMul(s: State, now: number) {
    if (settings.hurryQuiet && now - quietAt > 250) {
      quietAt = now;
      quietNow = s.clock.phase === "grow" && quiet(s, makeCtx(s));
    }
    const mul = clockMul(s, {
      sheetId: ui.sheets.id,
      sheetArg: ui.sheets.arg,
      settings,
      livePins: ui.pins.count,
      quietNow,
    });
    if (mul !== mulShown) {
      mulShown = mul;
      document.body.classList.toggle("clock-stopped", mul === 0);
      document.body.classList.toggle("hurrying", mul > 1);
    }
    return mul;
  }

  function syncUi(s: State, rdt: number, now: number) {
    guard("hud", () => ui.hud.sync(s, rdt));
    guard("dock", () => ui.dock.sync(s));
    guard("sheet", () => ui.sheets.sync(s));
    guard("cards", () => ui.cards.sync(s));
    guard("dialog", () => ui.dialog.sync(s, rdt));
    guard("pins", () => ui.pins.sync(s));
    guard("toasts", () => ui.toasts.sync());
    guard("screens", () => screens.auto(s));
    const sc = screens.current,
      upd = sc?.def.update;
    if (sc && upd) guard("screen", () => upd(sc.node, s, api));
    const dbg = app.debug;
    if (dbg) guard("debug", () => dbg.sync(s));
    if (
      s.clock.sub === "weekend" &&
      now - (app.savedAt || 0) > T.ui.autosaveWeekend * 1000
    )
      save();
  }

  function frame(now: number) {
    const rdt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    const g = app.game,
      s = g?.s,
      playing = app.mode === "play";
    if (g && s && playing) {
      const mul = guard("clockMul", () => uiMul(s, now)) ?? 1;
      if (!screens.current?.def.pauses)
        guard("tickReal", () => g.tickReal(rdt * mul));
      for (const ev of g.drain()) handle(ev);
      idleNudge(s, now);
      directorReturn(app, ui, screens, now);
    } else if (g) for (const ev of g.drain()) guard("R.fx", () => R.fx?.(ev));
    const view = g?.s || app.preview;
    if (view) guard("R.sync", () => R.sync(view, rdt));
    if (g && s && playing) syncUi(s, rdt, now);
    requestAnimationFrame(frame);
  }

  addEventListener(
    "pointerdown",
    (e) => {
      app.lastInput = performance.now();
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b instanceof HTMLButtonElement && !b.disabled) {
        audio.play("tick");
        audio.haptic(8);
      }
    },
    { capture: true, passive: true },
  );
  addEventListener(
    "keydown",
    () => {
      app.lastInput = performance.now();
    },
    { capture: true },
  );

  return function start() {
    document.body.classList.remove("booting");
    requestAnimationFrame((t) => {
      last = t;
      frame(t);
    });
  };
}
