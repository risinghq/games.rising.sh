// A game's saved progress on the account. The game keeps playing from its own
// local save; this module copies slots to the server and back. It never opens a
// blob: each game owns its format and version.

import { readJson, writeJson } from "@rising/storage-kit";
import {
  PLAYS_PATH,
  PROGRESS_PATH,
  type Fetcher,
  type Slot,
} from "./shared.ts";

export interface Remote<T = unknown> {
  version: number;
  data: T;
  updatedAt: number;
}

export type Push =
  | { status: "saved"; updatedAt: number }
  /** Another device saved first; `current` is the server's copy. */
  | { status: "conflict"; current: Remote }
  /** A visitor, an unreachable server or a refused save. Nothing changed. */
  | { status: "skipped" };

/**
 * What to do with one slot when the page loads signed in.
 * - `none`: nothing on either side.
 * - `push`: the server has no copy, or this device holds the copy it last synced.
 * - `pull`: this device has none.
 * - `ask`: both sides hold progress and this device never synced that copy.
 */
export type Plan = "none" | "push" | "pull" | "ask";

export function planSlot(
  hasLocal: boolean,
  remote: Remote | undefined,
  syncedAt: number | null,
): Plan {
  if (!remote) return hasLocal ? "push" : "none";
  if (!hasLocal) return "pull";
  return syncedAt === remote.updatedAt ? "push" : "ask";
}

export interface Sync {
  /** The server's slots for this game; null when signed out or unreachable. */
  pull(): Promise<Partial<Record<Slot, Remote>> | null>;
  push(slot: Slot, version: number, data: unknown): Promise<Push>;
  /** The `updatedAt` of the server copy this device last pulled or pushed. */
  syncedAt(slot: Slot): number | null;
  /** Take the server's copy as this device's own, after the player chose it. */
  adopt(slot: Slot, remote: Remote): void;
  recordPlay(seconds: number, result: string): Promise<void>;
}

const pageFetch: Fetcher = (path, init) => fetch(path, init);

const ledgerKey = (game: string) => `rising.sync.${game}`;

export function createSync(game: string, fetcher: Fetcher = pageFetch): Sync {
  const ledger = () => readJson<Record<string, number>>(ledgerKey(game), {});
  const remember = (slot: Slot, updatedAt: number) =>
    writeJson(ledgerKey(game), { ...ledger(), [slot]: updatedAt });
  const syncedAt = (slot: Slot) => ledger()[slot] ?? null;

  return {
    syncedAt,
    adopt: (slot, remote) => void remember(slot, remote.updatedAt),

    async pull() {
      try {
        const res = await fetcher(`${PROGRESS_PATH}/${game}`);
        if (!res.ok) return null;
        const body = (await res.json()) as {
          slots: Partial<Record<Slot, Remote>>;
        };
        return body.slots;
      } catch {
        return null;
      }
    },

    async push(slot, version, data) {
      try {
        const res = await fetcher(`${PROGRESS_PATH}/${game}/${slot}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            version,
            data,
            baseUpdatedAt: syncedAt(slot),
          }),
        });
        const body = (await res.json()) as {
          updatedAt?: number;
          current?: Remote;
        };
        if (res.ok && body.updatedAt !== undefined) {
          remember(slot, body.updatedAt);
          return { status: "saved", updatedAt: body.updatedAt };
        }
        if (res.status === 409 && body.current)
          return { status: "conflict", current: body.current };
        return { status: "skipped" };
      } catch {
        return { status: "skipped" };
      }
    },

    async recordPlay(seconds, result) {
      try {
        await fetcher(PLAYS_PATH, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            game,
            seconds: Math.max(0, Math.min(86400, Math.round(seconds))),
            result,
          }),
        });
      } catch {
        // A play that cannot be recorded is not worth interrupting the game.
      }
    },
  };
}
