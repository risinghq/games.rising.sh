import { beforeEach, expect, test, vi } from "vitest";
import { joinAccount } from "../src/main/account";
import { G, SAVE_KEY, newGame, readSave, saveGame } from "../src/state";

const store = new Map<string, string>();
const calls: { url: string; method: string; body?: string }[] = [];
let remote: Record<string, unknown> = {};

beforeEach(() => {
  store.clear();
  calls.length = 0;
  remote = {};
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
  vi.stubGlobal(
    "fetch",
    async (url: string, init?: { method?: string; body?: string }) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body });
      if ((init?.method ?? "GET") === "GET")
        return Response.json({ slots: remote });
      return Response.json({ updatedAt: 7 });
    },
  );
});

function story(stage: number) {
  const g = newGame();
  g.started = true;
  g.q.main = stage;
  return g;
}

test("a device with no story continues the account's", async () => {
  remote = {
    save: { version: 2, data: story(5), updatedAt: 3 },
  };
  expect(readSave()).toBeNull();
  await joinAccount();
  expect(readSave()?.q.main).toBe(5);
});

test("a save made after signing in reaches the account", async () => {
  remote = {};
  store.set(SAVE_KEY, JSON.stringify(story(2)));
  await joinAccount();
  Object.assign(G, story(4));
  saveGame(true);
  await vi.waitFor(() =>
    expect(calls.some((c) => c.method === "PUT")).toBe(true),
  );
  const put = calls.filter((c) => c.method === "PUT").at(-1)!;
  expect(JSON.parse(put.body!).data.q.main).toBe(4);
});

test("a visitor's save stays on the device", async () => {
  vi.stubGlobal("fetch", async () => new Response("no", { status: 401 }));
  await joinAccount();
  Object.assign(G, story(4));
  saveGame(true);
  expect(readSave()?.q.main).toBe(4);
});
