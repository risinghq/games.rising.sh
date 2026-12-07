import type { Push, Remote, Sync } from "@rising/account";
import { expect, test } from "vitest";
import { pushSave, reconcileSave } from "../src/account";
import { emptySave, recordRun, type RunResult, type Save } from "../src/save";

const run: RunResult = {
  score: 900,
  shots: 10,
  hits: 8,
  bestStreak: 4,
  wave: 2,
  mixes: 1,
  ruins: 0,
  playMs: 30000,
  painted: {},
};

const withRuns = (n: number): Save => {
  let save = emptySave();
  for (let i = 0; i < n; i++) save = recordRun(save, run);
  return save;
};

const remoteOf = (save: Save, updatedAt = 100): Remote => ({
  version: 1,
  data: save,
  updatedAt,
});

/** An in-memory account: one server copy and this device's ledger. */
function fakeAccount(server: Remote | undefined, ledger: number | null = null) {
  const calls = { pushed: [] as Save[], adopted: [] as number[] };
  const sync: Sync = {
    pull: async () => (server ? { save: server } : {}),
    syncedAt: () => ledger,
    adopt: (_slot, remote) => {
      ledger = remote.updatedAt;
      calls.adopted.push(remote.updatedAt);
    },
    push: async (_slot, _version, data): Promise<Push> => {
      if (server && server.updatedAt !== ledger)
        return { status: "conflict", current: server };
      calls.pushed.push(data as Save);
      server = remoteOf(data as Save, (server?.updatedAt ?? 0) + 1);
      ledger = server.updatedAt;
      return { status: "saved", updatedAt: server.updatedAt };
    },
    recordPlay: async () => {},
  };
  return { sync, calls };
}

const never = () => {
  throw new Error("asked");
};

test("a new device takes the account's save", async () => {
  const { sync } = fakeAccount(remoteOf(withRuns(5)));
  const settled = await reconcileSave(sync, emptySave(), never);
  expect(settled?.stats.runs).toBe(5);
});

test("a first sign-in sends this device's save up", async () => {
  const { sync, calls } = fakeAccount(undefined);
  const local = withRuns(2);
  expect(await reconcileSave(sync, local, never)).toEqual(local);
  expect(calls.pushed).toEqual([local]);
});

test("two unsynced saves ask once and keep the chosen one", async () => {
  const device = withRuns(2);
  const keepDevice = fakeAccount(remoteOf(withRuns(7)));
  expect(await reconcileSave(keepDevice.sync, device, () => "device")).toEqual(
    device,
  );
  expect(keepDevice.calls.pushed).toEqual([device]);

  const keepAccount = fakeAccount(remoteOf(withRuns(7)));
  const settled = await reconcileSave(
    keepAccount.sync,
    device,
    () => "account",
  );
  expect(settled?.stats.runs).toBe(7);
  expect(keepAccount.calls.pushed).toEqual([]);
});

test("a device that already synced pushes without asking", async () => {
  const { sync, calls } = fakeAccount(remoteOf(withRuns(2)), 100);
  const local = withRuns(3);
  await reconcileSave(sync, local, never);
  expect(calls.pushed).toEqual([local]);
});

test("a visitor keeps the local save and nothing is sent", async () => {
  const { sync, calls } = fakeAccount(undefined);
  sync.pull = async () => null;
  const local = withRuns(1);
  expect(await reconcileSave(sync, local, never)).toBeNull();
  expect(calls.pushed).toEqual([]);
});

test("a stale push yields to a save with more runs", async () => {
  const { sync } = fakeAccount(remoteOf(withRuns(9)), 50);
  const winner = await pushSave(sync, withRuns(3));
  expect(winner?.stats.runs).toBe(9);
});

test("a stale push with more runs overwrites the account", async () => {
  const { sync, calls } = fakeAccount(remoteOf(withRuns(2)), 50);
  const local = withRuns(6);
  expect(await pushSave(sync, local)).toBeNull();
  expect(calls.pushed).toEqual([local]);
});
