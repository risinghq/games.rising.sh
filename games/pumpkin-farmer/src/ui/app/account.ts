// The farm in the player's account. The local save stays the source the game reads; the account holds a copy so
// another device can continue it. The pictures and settings stay on the device.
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
  SAVE_VERSION,
  deserialize,
  serialize,
} from "../../sim/save.js";
import type { State } from "../../sim/types.js";
import { readSave } from "./store.js";

const ACCOUNT_WAIT_MS = 1500;
const sync = createSync("pumpkin-farmer");

// Later years rank above earlier ones whatever the day.
const progressOf = (s: State) => s.clock.year * 1000 + s.clock.day;

const farmCodec: SlotCodec<State> = {
  slot: "save",
  version: SAVE_VERSION,
  hasProgress: (s) => s.clock.phase !== "newgame",
  progress: progressOf,
  read: (remote) => deserialize(JSON.stringify(remote.data)),
  write: (s) => JSON.parse(serialize(s)),
};

let signedIn = false;
// Pushes run one at a time, in the order the farm was saved.
let queue: Promise<unknown> = Promise.resolve();
let playedYear = 0;
let playedAt = performance.now();

const askWhichFarm = (): Choice =>
  window.confirm(
    "Your account has a saved farm, and so does this device.\n\nOK uses the account's. Cancel keeps this device's and replaces the account's.",
  )
    ? "account"
    : "device";

async function settle() {
  const local = readSave();
  const settled = await settleSlot(
    sync,
    farmCodec,
    local ?? ({ clock: { phase: "newgame" } } as State),
    askWhichFarm,
  );
  signedIn = settled !== null;
  if (settled) writeItem(SAVE_KEY, serialize(settled));
}

/** Joins the account before the title shows, but never holds the title past a slow connection. */
export async function joinAccount() {
  await Promise.race([
    settle(),
    new Promise((resolve) => setTimeout(resolve, ACCOUNT_WAIT_MS)),
  ]).catch(() => undefined);
}

/** Sends a farm just saved on this device, and counts each new year as a play. */
export function shareSave(s: State) {
  if (!signedIn) return;
  queue = queue.then(async () => {
    const winner = await pushSlot(sync, farmCodec, s);
    if (winner) writeItem(SAVE_KEY, serialize(winner));
  });
  if (s.clock.year > playedYear) {
    if (playedYear > 0)
      void sync.recordPlay(
        (performance.now() - playedAt) / 1000,
        `year ${s.clock.year - 1}`,
      );
    playedYear = s.clock.year;
    playedAt = performance.now();
  }
}
