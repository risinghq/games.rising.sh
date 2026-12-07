import {
  pushSlot,
  settleSlot,
  type Push,
  type Remote,
  type SlotCodec,
  type Sync,
} from "@rising/account";
import { expect, test } from "vitest";

interface Save {
  runs: number;
}

const codec: SlotCodec<Save> = {
  slot: "save",
  version: 1,
  hasProgress: (save) => save.runs > 0,
  progress: (save) => save.runs,
  read: (remote) => remote.data as Save,
};

const remoteOf = (runs: number, updatedAt = 100): Remote => ({
  version: 1,
  data: { runs },
  updatedAt,
});

/** An in-memory account: one server copy and this device's ledger. */
function fakeAccount(server: Remote | undefined, ledger: number | null = null) {
  const pushed: Save[] = [];
  const sync: Sync = {
    pull: async () => (server ? { save: server } : {}),
    syncedAt: () => ledger,
    adopt: (_slot, remote) => void (ledger = remote.updatedAt),
    push: async (_slot, _version, data): Promise<Push> => {
      if (server && server.updatedAt !== ledger)
        return { status: "conflict", current: server };
      pushed.push(data as Save);
      server = remoteOf((data as Save).runs, (server?.updatedAt ?? 0) + 1);
      ledger = server.updatedAt;
      return { status: "saved", updatedAt: server.updatedAt };
    },
    recordPlay: async () => {},
  };
  return { sync, pushed };
}

const never = () => {
  throw new Error("asked");
};

test("a new device takes the account's save", async () => {
  const { sync } = fakeAccount(remoteOf(5));
  expect(await settleSlot(sync, codec, { runs: 0 }, never)).toEqual({
    runs: 5,
  });
});

test("a first sign-in sends this device's save up", async () => {
  const { sync, pushed } = fakeAccount(undefined);
  expect(await settleSlot(sync, codec, { runs: 2 }, never)).toEqual({
    runs: 2,
  });
  expect(pushed).toEqual([{ runs: 2 }]);
});

test("two unsynced saves ask once and keep the chosen one", async () => {
  const keepDevice = fakeAccount(remoteOf(7));
  expect(
    await settleSlot(keepDevice.sync, codec, { runs: 2 }, () => "device"),
  ).toEqual({ runs: 2 });
  expect(keepDevice.pushed).toEqual([{ runs: 2 }]);

  const keepAccount = fakeAccount(remoteOf(7));
  expect(
    await settleSlot(keepAccount.sync, codec, { runs: 2 }, () => "account"),
  ).toEqual({ runs: 7 });
  expect(keepAccount.pushed).toEqual([]);
});

test("a device that already synced pushes without asking", async () => {
  const { sync, pushed } = fakeAccount(remoteOf(2), 100);
  await settleSlot(sync, codec, { runs: 3 }, never);
  expect(pushed).toEqual([{ runs: 3 }]);
});

test("a visitor keeps the local save and nothing is sent", async () => {
  const { sync, pushed } = fakeAccount(undefined);
  sync.pull = async () => null;
  expect(await settleSlot(sync, codec, { runs: 1 }, never)).toBeNull();
  expect(pushed).toEqual([]);
});

test("a stale push yields to a save with more progress", async () => {
  const { sync } = fakeAccount(remoteOf(9), 50);
  expect(await pushSlot(sync, codec, { runs: 3 })).toEqual({ runs: 9 });
});

test("a stale push with more progress overwrites the account", async () => {
  const { sync, pushed } = fakeAccount(remoteOf(2), 50);
  expect(await pushSlot(sync, codec, { runs: 6 })).toBeNull();
  expect(pushed).toEqual([{ runs: 6 }]);
});

test("the codec decides what is uploaded", async () => {
  const { sync, pushed } = fakeAccount(undefined);
  const slim: SlotCodec<Save & { big: string }> = {
    ...codec,
    read: (remote) => ({ ...(remote.data as Save), big: "" }),
    write: ({ runs }) => ({ runs }),
  };
  await pushSlot(sync, slim, { runs: 1, big: "x".repeat(1000) });
  expect(pushed).toEqual([{ runs: 1 }]);
});
