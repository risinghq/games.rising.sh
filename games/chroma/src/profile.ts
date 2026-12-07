import { createSync, pushSlot, settleSlot, type Choice } from "@rising/account";
import { readItem, writeJson } from "@rising/storage-kit";
import { saveCodec } from "./account";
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

const sync = createSync("chroma");
// Pushes run one at a time, in the order the player made the changes.
let queue: Promise<unknown> = Promise.resolve();
let signedIn = false;

export function profile(): Save {
  return current;
}

function keep(save: Save): Save {
  current = save;
  writeJson(SAVE_KEY, current);
  if (signedIn) {
    queue = queue.then(async () => {
      const winner = await pushSlot(sync, saveCodec, current);
      if (winner) keep(winner);
    });
  }
  return current;
}

/**
 * Joins the player's account if they are signed in: takes the account's save,
 * sends this device's, or asks once when both hold runs.
 */
export async function syncProfile(choose: () => Promise<Choice> | Choice) {
  const settled = await settleSlot(sync, saveCodec, current, choose);
  signedIn = settled !== null;
  if (settled) keep(settled);
}

export function updateSettings(patch: Partial<Settings>): Save {
  return keep({ ...current, settings: { ...current.settings, ...patch } });
}

export function commitRun(run: RunResult): Save {
  if (signedIn) void sync.recordPlay(run.playMs / 1000, `score ${run.score}`);
  return keep(recordRun(current, run));
}

export function resetStats(): Save {
  return keep({ ...parseSave(null), settings: current.settings });
}
