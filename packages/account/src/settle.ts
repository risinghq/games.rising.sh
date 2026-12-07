// The load-time and save-time rules every game shares when it copies one slot
// to the account. A game describes its save with a `SlotCodec` and keeps the
// rest of its code ignorant of the server.

import { planSlot, type Remote, type Sync } from "./sync.ts";
import type { Slot } from "./shared.ts";

export type Choice = "account" | "device";

export interface SlotCodec<T> {
  slot: Slot;
  version: number;
  /** Whether the save holds anything a player would mind losing. */
  hasProgress(save: T): boolean;
  /** How far along the save is; the larger one wins a conflict. */
  progress(save: T): number;
  /** The game's save, rebuilt from the server's copy. */
  read(remote: Remote): T;
  /** What to send; defaults to the save as it is. */
  write?(save: T): unknown;
}

const upload = <T>(codec: SlotCodec<T>, save: T) =>
  codec.write ? codec.write(save) : save;

function take<T>(sync: Sync, codec: SlotCodec<T>, remote: Remote): T {
  sync.adopt(codec.slot, remote);
  return codec.read(remote);
}

/**
 * Sends the save to the account. When another device saved first, the copy
 * with more progress wins; the winner is returned when it is the server's.
 */
export async function pushSlot<T>(
  sync: Sync,
  codec: SlotCodec<T>,
  local: T,
): Promise<T | null> {
  const send = () => sync.push(codec.slot, codec.version, upload(codec, local));
  const result = await send();
  if (result.status !== "conflict") return null;
  const remote = codec.read(result.current);
  if (codec.progress(remote) > codec.progress(local))
    return take(sync, codec, result.current);
  sync.adopt(codec.slot, result.current);
  await send();
  return null;
}

/**
 * Settles this device's save against the account's when the game opens. The
 * returned save is the one to play on; null means the account is out of reach.
 * `choose` runs only when both sides hold progress this device never synced.
 */
export async function settleSlot<T>(
  sync: Sync,
  codec: SlotCodec<T>,
  local: T,
  choose: () => Promise<Choice> | Choice,
): Promise<T | null> {
  const slots = await sync.pull();
  if (!slots) return null;
  const remote = slots[codec.slot];
  const plan = planSlot(
    codec.hasProgress(local),
    remote,
    sync.syncedAt(codec.slot),
  );
  if (plan === "none") return local;
  if (remote && plan === "pull") return take(sync, codec, remote);
  if (remote && plan === "ask" && (await choose()) === "account")
    return take(sync, codec, remote);
  if (remote) sync.adopt(codec.slot, remote);
  return (await pushSlot(sync, codec, local)) ?? local;
}
