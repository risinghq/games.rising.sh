// Browser storage and the settings and save it holds. Every write is best effort: private mode or a full disk never throws.
import { itemKeys, readItem, removeItem, writeItem } from "@rising/storage-kit";
import { SAVE_KEY, deserialize } from "../../sim/save.js";
import type { State } from "../../sim/types.js";
import type { Prefs } from "../../sim/state.js";
import {
  DEFAULT_SETTINGS,
  type SettingKey,
  type Settings,
} from "../../sim/settings.js";
import { T } from "../../sim/tuning.js";

const SETTINGS_KEY = "qsc.settings";
/** The settings the sim also holds as prefs; they are copied onto a game when it attaches. */
export const SIM_PREFS: readonly (keyof Prefs & SettingKey)[] = [
  "autoSlowCreaks",
  "relaxedRegister",
];

// Storage full: the farm matters more than the pictures. Drop scrapbook photos (oldest first, the newest last) and the
// carving mask until the write fits; if it never does, put them back. Returns whether it was written.
export function setOrMakeRoom(k: string, v: string) {
  if (writeItem(k, v)) return true;
  const spare = itemKeys()
    .filter((x) => x.startsWith("qsc.photo.") && x !== k)
    .sort((a, b) => +(a.split(".").pop() ?? "") - +(b.split(".").pop() ?? ""));
  const dropped: [string, string][] = [];
  for (const x of ["qsc.carve", ...spare]) {
    const old = readItem(x);
    if (old == null) continue;
    removeItem(x);
    dropped.push([x, old]);
    if (writeItem(k, v)) return true;
  }
  for (const [x, old] of dropped) writeItem(x, old);
  return false;
}

export function loadSettings(): Settings {
  try {
    return {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(readItem(SETTINGS_KEY) || "{}"),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
export function saveSettings(settings: Settings) {
  writeItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function readSave(): State | null {
  const raw = readItem(SAVE_KEY);
  if (!raw) return null;
  try {
    return deserialize(raw);
  } catch (e) {
    console.warn("Quarter Sun Cove: the save could not be read", e);
    return null;
  }
}
export const hasAnySave = () => !!readItem(SAVE_KEY);

// scrapbook reveal photos live in their own keys so a failed photo write never loses the save (§3.10)
export const photos = {
  save(year: number, url: string) {
    const ok = writeItem(`qsc.photo.${year}`, url); // (never at the save's expense: no making room for a photo)
    for (
      let y = year - T.winter.scrapbook.keep;
      y > 0 && readItem(`qsc.photo.${y}`) != null;
      y--
    )
      removeItem(`qsc.photo.${y}`);
    return ok;
  },
  load: (year: number) => readItem(`qsc.photo.${year}`),
};
