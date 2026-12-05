// The api the slice UIs get (types.ts, Api). Most methods reach a part of the UI, so the parts are read when a method
// runs, not when the api is built.
import * as audio from "../audio.js";
import { openBubble } from "../bubble.js";
import { confirmModal } from "../cards.js";
import { photos } from "./store.js";
import type { Action } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { AppState, Parts } from "./state.js";

// failures a player never caused by tapping: no toast, no thunk
const QUIET_FAIL = new Set([
  "story/dialogSeen",
  "story/goalDone",
  "events/tap",
  "clock/pause",
  "hands/close",
]);

/** The methods that other modules own; createApp wires them after those modules exist. */
export type Wired = Pick<
  Api,
  | "openScreen"
  | "closeScreen"
  | "followGoal"
  | "setSetting"
  | "saveAndQuit"
  | "save"
> & { screenOpen(): boolean };

export function createApi(app: AppState, ui: Parts, wired: Wired): Api {
  const { R, settings } = app;
  const api: Api = {
    R,
    settings,
    get game() {
      return app.game;
    },
    s: () => app.game?.s || null,
    dispatch(a: Action) {
      if (!app.game) return { ok: false, reason: "no game", events: [] };
      const r = app.game.dispatch(a);
      for (const ev of r.events) ev.mine = true; // the answer to a tap: its toasts show at once (toasts.js)
      app.debug?.action();
      if (!r.ok && r.reason && !QUIET_FAIL.has(a.type) && !a.quiet) {
        ui.toasts.toast(
          r.reason.charAt(0).toUpperCase() + r.reason.slice(1),
          "bad",
        );
        audio.play("thunk");
      }
      return r;
    },
    openSheet: (id, arg) => ui.sheets.open(id, arg),
    closeSheet: () => ui.sheets.close(),
    currentSheet: () => ui.sheets.id,
    openScreen: (id) => wired.openScreen(id),
    closeScreen: () => wired.closeScreen(),
    toast: (text, cls, ic) => ui.toasts.toast(text, cls, ic),
    notable: (text, opts) => ui.toasts.notable(text, opts),
    caption: (text) => ui.toasts.caption(text),
    sound(name, opts) {
      const cap = audio.play(
        name,
        opts
          ? {
              type: "sound",
              name,
              ...(typeof opts.pitch === "number" ? { pitch: opts.pitch } : {}),
              ...(typeof opts.mine === "boolean" ? { mine: opts.mine } : {}),
            }
          : undefined,
      );
      if (cap) ui.toasts.caption(cap);
    },
    haptic: (ms) => audio.haptic(ms),
    glide(x, z, zoom, ms = 600) {
      app.glides = (app.glides ?? 0) + 1;
      R.cam?.glide?.(x, z, zoom, settings.reduceMotion ? 0 : ms);
    },
    home() {
      R.cam?.home?.(settings.reduceMotion ? 0 : undefined);
    },
    confirm: (text, opts) => confirmModal(text, opts).then((v) => v === true),
    markTouched() {
      app.touchedAt = performance.now();
      app.lastInput = app.touchedAt;
    },
    followGoal: (g) => wired.followGoal(g),
    setSetting: (key, value) => wired.setSetting(key, value),
    saveAndQuit: () => wired.saveAndQuit(),
    save: () => wired.save(),
    photo: photos,
    closeTop() {
      if (wired.screenOpen()) {
        wired.closeScreen();
        return true;
      }
      if (ui.sheets.id) {
        ui.sheets.close();
        return true;
      }
      if (ui.dialog.open) {
        ui.dialog.tap();
        return true;
      }
      return false;
    },
    blockedByUi: () => app.mode !== "play" || ui.cards.open,
    // a tap that closed a dialogue card or a banner must not land on the farm behind it (input.js asks before every world tap)
    dialogJustTapped: () => ui.dialog.justTapped || ui.banner.justTapped,
    // [foundation] the shared moment components (plan §2.2): a banner for good news, a quick bubble, a caption over a thing
    payoff: (o) => ui.banner.payoff(o),
    bubble: (d) =>
      openBubble(api, {
        ...d,
        at:
          d.at == null
            ? { x: 0, y: 0, z: 0 }
            : { x: d.at.x, y: d.at.y, z: d.at.z },
        lift: d.lift,
      }).then((v) => String(v)),
    captionAt(at, text, opts) {
      const n = ui.caption.show({ x: at.x, y: at.y, z: at.z }, text, {
        onTap: null,
        cls: null,
        ...(opts?.ms === undefined ? {} : { ms: opts.ms }),
      });
      if (n) {
        if (opts?.cls) n.classList.add(...opts.cls.split(" ").filter(Boolean));
        if (opts?.onTap) {
          n.classList.add("tappable");
          n.addEventListener("click", (e: Event) => {
            e.stopPropagation();
            ui.caption.hide();
            opts.onTap?.();
          });
        }
      }
      return n;
    },
    reinset: () => ui.sheets.inset(),
  };
  return api;
}
