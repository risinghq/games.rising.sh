import { planSlot, type Remote, type Sync } from "@rising/account";
import { parseSave, SAVE_VERSION, type Save } from "./save";

export type Choice = "account" | "device";

const hasProgress = (save: Save) => save.stats.runs > 0;

const asSave = (remote: Remote) => parseSave(JSON.stringify(remote.data));

function take(sync: Sync, remote: Remote): Save {
  sync.adopt("save", remote);
  return asSave(remote);
}

/**
 * Sends the save to the account. When another device saved first, the copy
 * with more runs wins and is returned for the game to play on.
 */
export async function pushSave(sync: Sync, local: Save): Promise<Save | null> {
  const result = await sync.push("save", SAVE_VERSION, local);
  if (result.status !== "conflict") return null;
  if (asSave(result.current).stats.runs > local.stats.runs)
    return take(sync, result.current);
  sync.adopt("save", result.current);
  await sync.push("save", SAVE_VERSION, local);
  return null;
}

/**
 * Settles this device's save against the account's when the game opens. The
 * returned save is the one to play on; null means the account is out of reach.
 * `choose` runs only when both sides hold runs this device never synced.
 */
export async function reconcileSave(
  sync: Sync,
  local: Save,
  choose: () => Promise<Choice> | Choice,
): Promise<Save | null> {
  const slots = await sync.pull();
  if (!slots) return null;
  const remote = slots.save;
  const plan = planSlot(hasProgress(local), remote, sync.syncedAt("save"));
  if (plan === "none") return local;
  if (remote && plan === "pull") return take(sync, remote);
  if (remote && plan === "ask" && (await choose()) === "account")
    return take(sync, remote);
  if (remote) sync.adopt("save", remote);
  return (await pushSave(sync, local)) ?? local;
}
