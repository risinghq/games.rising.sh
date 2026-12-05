import * as audio from "../audio.js";
import { saveSettings } from "./store.js";
import type { Settings, SettingKey } from "../../sim/settings.js";
import type { App, Parts } from "./state.js";

export function createSettings(app: App, ui: Parts) {
  const { settings, api } = app;
  function apply() {
    audio.configure(settings);
    document.body.classList.toggle("reduce-motion", !!settings.reduceMotion);
    document.documentElement.style.setProperty(
      "--ts",
      String(settings.textScale || 1),
    );
  }
  function set<K extends SettingKey>(key: K, value: Settings[K]) {
    settings[key] = value;
    saveSettings(settings);
    apply();
    if ((key === "autoSlowCreaks" || key === "relaxedRegister") && app.game)
      api.dispatch({ type: "prefs/set", key, value: !!value, quiet: true });
    if (key === "textScale") requestAnimationFrame(() => ui.sheets.inset());
  }
  apply();
  return { set };
}
