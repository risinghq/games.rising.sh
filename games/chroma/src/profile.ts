import { readItem, writeJson } from "@rising/storage-kit";
import {
  parseSave,
  recordRun,
  SAVE_KEY,
  type RunResult,
  type Save,
  type Settings,
} from "./save";

// The one owner of the player's save. A failed write leaves the game running
// on the in-memory copy.
let current: Save = parseSave(readItem(SAVE_KEY));

export function profile(): Save {
  return current;
}

export function updateSettings(patch: Partial<Settings>): Save {
  current = { ...current, settings: { ...current.settings, ...patch } };
  writeJson(SAVE_KEY, current);
  return current;
}

export function commitRun(run: RunResult): Save {
  current = recordRun(current, run);
  writeJson(SAVE_KEY, current);
  return current;
}

export function resetStats(): Save {
  current = { ...parseSave(null), settings: current.settings };
  writeJson(SAVE_KEY, current);
  return current;
}
