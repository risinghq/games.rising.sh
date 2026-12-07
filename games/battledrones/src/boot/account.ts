// The career in the player's account. The local career stays what the menus read; the account holds a copy so another
// device continues it. Settings, the sound-duel record and the duel tokens stay on the device.
import {
  createSync,
  pushSlot,
  settleSlot,
  type Choice,
  type SlotCodec,
} from "@rising/account";
import {
  loadCareer,
  onMatchBanked,
  parseCareer,
  saveCareer,
  type CareerData,
} from "../core/career";

const ACCOUNT_WAIT_MS = 1500;
const sync = createSync("battledrones");

const careerCodec: SlotCodec<CareerData> = {
  slot: "save",
  version: 1,
  hasProgress: (c) => c.xp > 0 || c.wins + c.losses > 0,
  progress: (c) => c.xp,
  read: (remote) => parseCareer(remote.data),
};

let signedIn = false;
// Pushes run one at a time, in the order the matches ended.
let queue: Promise<unknown> = Promise.resolve();

const askWhichCareer = (): Choice =>
  window.confirm(
    "Your account has a Battle Drones career, and so does this device.\n\nOK uses the account's. Cancel keeps this device's and replaces the account's.",
  )
    ? "account"
    : "device";

async function settle() {
  const settled = await settleSlot(
    sync,
    careerCodec,
    loadCareer(),
    askWhichCareer,
  );
  signedIn = settled !== null;
  if (settled) saveCareer(settled);
}

onMatchBanked((career, result) => {
  if (!signedIn) return;
  void sync.recordPlay(result.secs, result.won ? "won" : "lost");
  queue = queue.then(async () => {
    const winner = await pushSlot(sync, careerCodec, career);
    if (winner) saveCareer(winner);
  });
});

/** Joins the account before the menu shows, but never holds the menu past a slow connection. */
export async function joinAccount() {
  await Promise.race([
    settle(),
    new Promise((resolve) => setTimeout(resolve, ACCOUNT_WAIT_MS)),
  ]).catch(() => undefined);
}
