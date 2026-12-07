import { createSync, pushSlot, settleSlot, type Choice } from "@rising/account";
import { saveCodec } from "./save.js";
import { Game, onPersist, persist } from "./state.js";

const sync = createSync("tree-appreciator");

let signedIn = false;
let sending = false;
let dirty = false;

const askWhichSave = (): Choice =>
  window.confirm(
    "Your account has a saved Tree Appreciator record, and so does this device.\n\nOK uses the account's. Cancel keeps this device's and replaces the account's.",
  )
    ? "account"
    : "device";

// Saves come in bursts; one push in flight carries the latest of them.
async function flush(): Promise<void> {
  sending = true;
  try {
    while (dirty) {
      dirty = false;
      const winner = await pushSlot(sync, saveCodec, Game.save);
      if (winner) {
        Game.save = winner;
        persist();
      }
    }
  } finally {
    sending = false;
  }
}

function pushSoon(): void {
  if (!signedIn) return;
  dirty = true;
  if (!sending) void flush();
}

/**
 * Joins the player's account if they are signed in: takes the account's save,
 * sends this device's, or asks once when both hold progress.
 */
export async function joinAccount(): Promise<void> {
  const settled = await settleSlot(sync, saveCodec, Game.save, askWhichSave);
  if (!settled) return;
  Game.save = settled;
  persist();
  signedIn = true;
  onPersist(pushSoon);
}

export function recordLevel(no: number, seconds: number): void {
  if (signedIn) void sync.recordPlay(seconds, `level ${no}`);
}
