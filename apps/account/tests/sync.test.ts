import { createSync, planSlot, signIn, signUp } from "@rising/account";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { browserFetcher, freshDatabase, workerOver } from "./support.ts";

/** The browser's storage, which the games' save helpers read and write. */
const storage = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => void storage.set(key, value),
  removeItem: (key: string) => void storage.delete(key),
  clear: () => storage.clear(),
};

beforeEach(() => {
  storage.clear();
  vi.stubGlobal("localStorage", localStorage);
});

/** One browser: its own cookie, its own localStorage ledger. */
async function device(db: ReturnType<typeof freshDatabase>, join: boolean) {
  const fetcher = browserFetcher(workerOver(db).call);
  if (join)
    await signUp(
      { name: "Ada", email: "ada@example.com", password: "correct horse" },
      fetcher,
    );
  return fetcher;
}

describe("the sync client", () => {
  it("skips quietly for a visitor", async () => {
    const fetcher = await device(freshDatabase(), false);
    const sync = createSync("chroma", fetcher);
    expect(await sync.pull()).toBeNull();
    expect(await sync.push("save", 1, { a: 1 })).toEqual({ status: "skipped" });
    await sync.recordPlay(30, "won");
  });

  it("pushes a save and pulls it back, then keeps pushing from the new base", async () => {
    const fetcher = await device(freshDatabase(), true);
    const sync = createSync("chroma", fetcher);

    const first = await sync.push("save", 3, { ducks: 2 });
    expect(first.status).toBe("saved");
    expect(await sync.pull()).toMatchObject({
      save: { version: 3, data: { ducks: 2 } },
    });
    expect((await sync.push("save", 3, { ducks: 3 })).status).toBe("saved");
  });

  it("reports a conflict when another device saved first, then saves after adopting", async () => {
    const db = freshDatabase();
    const phone = createSync("chroma", await device(db, true));
    await phone.push("save", 1, "phone");

    // The laptop signs in to the same account with storage of its own.
    localStorage.clear();
    const fetcher = browserFetcher(workerOver(db).call);
    await signIn(
      { email: "ada@example.com", password: "correct horse" },
      fetcher,
    );
    const laptop = createSync("chroma", fetcher);

    const clash = await laptop.push("save", 1, "laptop");
    expect(clash).toMatchObject({
      status: "conflict",
      current: { data: "phone" },
    });
    if (clash.status !== "conflict") return;
    laptop.adopt("save", clash.current);
    expect((await laptop.push("save", 1, "laptop")).status).toBe("saved");
    expect(await laptop.pull()).toMatchObject({ save: { data: "laptop" } });
  });
});

describe("planning a slot on sign-in", () => {
  const remote = { version: 1, data: "r", updatedAt: 10 };

  it.each([
    ["nothing anywhere", false, undefined, null, "none"],
    ["only local progress", true, undefined, null, "push"],
    ["only server progress", false, remote, null, "pull"],
    ["local is the copy last synced", true, remote, 10, "push"],
    ["both sides, never synced", true, remote, null, "ask"],
    ["both sides, server moved on", true, remote, 5, "ask"],
  ] as const)("%s", (_name, hasLocal, theirs, syncedAt, plan) => {
    expect(planSlot(hasLocal, theirs, syncedAt)).toBe(plan);
  });
});
