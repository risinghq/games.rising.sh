// The story save in the player's account. The local save stays what the title and the game read; the account holds a
// copy so another device continues it. The editor's areas, settings and the Long Field checkpoint stay on the device.
import {
  createSync,
  pushSlot,
  settleSlot,
  type Choice,
  type SlotCodec,
} from "@rising/account";
import { writeItem } from "@rising/storage-kit";
import {
  SAVE_KEY,
  newGame,
  onSaved,
  readSave,
  type RulesGameState,
} from "../state.js";

const ACCOUNT_WAIT_MS = 1500;
const sync = createSync("emberwick");

// The story stage first, then the ending, then the sparks given.
const progressOf = (g: RulesGameState) =>
  (g.q.main ?? 0) * 100 + (g.ending ? 50 : 0) + g.sparks.length;

const storyCodec: SlotCodec<RulesGameState> = {
  slot: "save",
  version: 2,
  hasProgress: (g) => progressOf(g) > 0,
  progress: progressOf,
  read: (remote) => {
    const d = remote.data as Partial<RulesGameState> | null;
    if (!d || d.v !== 2 || !d.q || !Array.isArray(d.sparks))
      throw new Error("not an Emberwick save");
    return d as RulesGameState;
  },
};

let signedIn = false;
let sending = false;
let latest: RulesGameState | null = null;
let ended = false;

const askWhichSave = (): Choice =>
  window.confirm(
    "Your account has a saved Emberwick story, and so does this device.\n\nOK uses the account's. Cancel keeps this device's and replaces the account's.",
  )
    ? "account"
    : "device";

// Saves come in bursts; one push in flight carries the latest of them.
async function flush(): Promise<void> {
  sending = true;
  try {
    while (latest) {
      const g = latest;
      latest = null;
      const winner = await pushSlot(sync, storyCodec, g);
      if (winner) writeItem(SAVE_KEY, JSON.stringify(winner));
    }
  } finally {
    sending = false;
  }
}

async function settle() {
  const settled = await settleSlot(
    sync,
    storyCodec,
    readSave() ?? newGame(),
    askWhichSave,
  );
  signedIn = settled !== null;
  if (settled && progressOf(settled) > 0)
    writeItem(SAVE_KEY, JSON.stringify(settled));
}

onSaved((g) => {
  if (!signedIn) return;
  if (g.ending && !ended) {
    ended = true;
    void sync.recordPlay(g.stats.play, `ending ${g.ending}`);
  }
  latest = g;
  if (!sending) void flush();
});

/** Joins the account before the title offers Continue, but never holds it past a slow connection. */
export async function joinAccount() {
  await Promise.race([
    settle(),
    new Promise((resolve) => setTimeout(resolve, ACCOUNT_WAIT_MS)),
  ]).catch(() => undefined);
}
