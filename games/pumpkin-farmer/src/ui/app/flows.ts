// Moving between title, new farm and play: attaching and detaching a Game, and the fog curtain between scenes.
import { need } from "../dom.js";
import { warmPortraits } from "../dialog.js";
import { showTitle, hideTitle, newFarmFlow, frameTitle } from "../title.js";
import { T } from "../../sim/tuning.js";
import { Game, createGame } from "../../sim/game.js";
import { summary } from "../../sim/save.js";
import { jumpTo } from "../../sim/bots.js";
import type { NewGameOpts } from "../../sim/game.js";
import { guard } from "./guard.js";
import { SIM_PREFS, hasAnySave, readSave } from "./store.js";
import type { Screens } from "./screens.js";
import type { App, Parts } from "./state.js";

export function createFlows(
  app: App,
  ui: Parts,
  screens: Screens,
  save: () => boolean,
) {
  const { api, R, settings, params } = app;

  function attach(game: Game) {
    app.game = game;
    app.preview = null;
    app.mode = "play";
    app.lastInput = performance.now();
    hideTitle();
    need("#game-ui").hidden = false;
    ui.hud.reset();
    ui.dock.reset();
    for (const k of SIM_PREFS)
      if (game.s.prefs[k] !== settings[k])
        game.dispatch({ type: "prefs/set", key: k, value: settings[k] });
    game.drain();
    R.cam?.title?.(false);
    // frame the whole farm for the game's HUD and tray (the new-farm flow left the camera on the stand); an intro's
    // glide, shown by the dialog in the next frame, takes over from here
    ui.sheets.inset();
    api.home();
    requestAnimationFrame(() => ui.sheets.inset());
    warmPortraitsIdle(["gran", "hal", "moss"], game.s.meta.species); // year 1's first speakers
  }
  function detach() {
    app.game = null;
    app.mode = "title";
    need("#game-ui").hidden = true;
    ui.cards.hide();
    ui.pins.clear();
    ui.toasts.clear();
    ui.banner.clear();
    ui.caption.hide();
    screens.close();
  }
  function showTitleScreen() {
    const s = readSave();
    app.mode = "title";
    app.preview = s || createGame({ seed: params.seed ?? 1 });
    showTitle(
      { ...app, game: null, preview: null },
      { save: s ? summary(s) : null },
    ); // frames the camera between the title and the buttons
    R.cam?.title?.(true);
    warmPortraitsIdle(["mayor", ...T.species.list]); // the new-farm flow's Mayor and species picker
  }
  function saveAndQuit() {
    save();
    ui.sheets.close();
    detach();
    showTitleScreen();
  }
  // Each portrait is drawn on a little offscreen renderer (tens of ms on a phone; then cached). Draw the ones the next
  // minutes need one at a time while nothing else is happening, so a dialogue card or the species picker never stalls.
  function warmPortraitsIdle(keys: string[], species?: string) {
    const idle =
      globalThis.requestIdleCallback || ((fn) => setTimeout(fn, 250));
    const next = () => {
      const k = keys.shift();
      if (!k) return;
      guard("portrait", () => R.portrait?.(k, species ? { species } : {}));
      idle(next, { timeout: 3000 });
    };
    idle(next, { timeout: 3000 });
  }
  // the fog curtain: Marlene rolls in over the change of scene, then lifts. The 3D fog thickens with the CSS veil
  // and eases back to the day's own fog as it lifts, so the farm comes out of real fog.
  function curtain(mid: () => void, hold = 450) {
    const c = need("#curtain");
    if (settings.reduceMotion) {
      mid();
      return;
    }
    c.classList.add("on");
    R.setFogOverride?.(0.75);
    setTimeout(() => {
      mid();
      setTimeout(() => {
        c.classList.remove("on");
        R.setFogOverride?.(0);
      }, hold);
    }, 500);
  }

  function continueGame() {
    const s = readSave();
    if (s) {
      warmPortraits(api, s);
      curtain(() => attach(new Game(s)));
    }
  }
  async function newFarm() {
    // (any save at all, even one this version can't read, is somebody's farm: ask before replacing it)
    if (
      hasAnySave() &&
      !(await api.confirm(
        "Your current farm will be replaced. Start a new one?",
        { yes: "New farm", no: "Keep my farm", title: "Start over?" },
      ))
    )
      return;
    const s = createGame({
      seed: params.seed ?? Math.floor(Math.random() * 1e9) + 1,
    });
    app.game = new Game(s);
    app.preview = null;
    app.mode = "newfarm";
    newFarmFlow({ ...app, game: null, preview: null }, s, () => {
      app.game?.dispatch({ type: "newgame/start" });
      warmPortraits(api, s); // while Marlene's curtain is down (Gran speaks the moment it lifts)
      const g0 = app.game;
      if (g0) curtain(() => attach(g0), 900);
    });
  }
  function startNow(opts: NewGameOpts = {}) {
    const s = createGame({ seed: params.seed ?? 1, ...opts });
    const g = new Game(s);
    g.dispatch({ type: "newgame/start" });
    if (params.jump) jumpTo(s, params.jump);
    attach(g);
    if (params.speed != null)
      api.dispatch({ type: "clock/speed", speed: +params.speed, quiet: true });
    return g;
  }

  addEventListener("resize", () => {
    if (app.mode === "title") frameTitle(api);
  });
  return {
    attach,
    detach,
    showTitleScreen,
    saveAndQuit,
    continueGame,
    newFarm,
    startNow,
  };
}
export type Flows = ReturnType<typeof createFlows>;
