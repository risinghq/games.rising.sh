import { AUTH_PATH, PLAYS_PATH, PROGRESS_PATH } from "@rising/account";
import { describe, expect, it } from "vitest";
import { ORIGIN, freshDatabase, workerOver } from "./support.ts";

type Call = ReturnType<typeof workerOver>["call"];

async function signUp(call: Call, email: string) {
  const res = await call(`${AUTH_PATH}/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ name: "Ada", email, password: "correct horse" }),
  });
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

async function signedUp(email: string) {
  const db = freshDatabase();
  const { call } = workerOver(db);
  return { db, call, cookie: await signUp(call, email) };
}

const put = (cookie: string, path: string, body: unknown) =>
  [
    path,
    {
      method: "PUT",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify(body),
    },
  ] as const;

const save = (data: unknown, baseUpdatedAt: number | null) => ({
  version: 1,
  data,
  baseUpdatedAt,
});

describe("saved progress", () => {
  it("refuses a visitor", async () => {
    const { call } = workerOver(freshDatabase());
    expect((await call(`${PROGRESS_PATH}/chroma`)).status).toBe(401);
    expect(
      (await call(PLAYS_PATH, { method: "POST", body: "{}" })).status,
    ).toBe(401);
  });

  it("stores a slot and returns it on the next visit", async () => {
    const { call, cookie } = await signedUp("ada@example.com");
    const first = await call(
      ...put(cookie, `${PROGRESS_PATH}/chroma/save`, {
        version: 2,
        data: { ducks: [1, 2] },
        baseUpdatedAt: null,
      }),
    );
    expect(first.status).toBe(200);
    const { updatedAt } = (await first.json()) as { updatedAt: number };

    const read = await call(`${PROGRESS_PATH}/chroma`, { headers: { cookie } });
    expect(await read.json()).toEqual({
      slots: { save: { version: 2, data: { ducks: [1, 2] }, updatedAt } },
    });
  });

  it("rejects a stale write and hands back the newer save", async () => {
    const { call, cookie } = await signedUp("ada@example.com");
    const path = `${PROGRESS_PATH}/chroma/save`;
    const stored = await call(...put(cookie, path, save("phone", null)));
    const { updatedAt } = (await stored.json()) as { updatedAt: number };

    const stale = await call(...put(cookie, path, save("laptop", null)));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({
      current: { data: "phone", updatedAt },
    });

    const fresh = await call(...put(cookie, path, save("laptop", updatedAt)));
    expect(fresh.status).toBe(200);
  });

  it("keeps each account's saves apart", async () => {
    const { db, call, cookie } = await signedUp("ada@example.com");
    await call(
      ...put(cookie, `${PROGRESS_PATH}/chroma/save`, save("ada", null)),
    );
    const other = await signUp(workerOver(db).call, "bo@example.com");
    const read = await workerOver(db).call(`${PROGRESS_PATH}/chroma`, {
      headers: { cookie: other },
    });
    expect(await read.json()).toEqual({ slots: {} });
  });

  it.each([
    ["an unknown slot", `${PROGRESS_PATH}/chroma/loot`, save(1, null)],
    ["a bad game name", `${PROGRESS_PATH}/Chroma!/save`, save(1, null)],
    [
      "a missing version",
      `${PROGRESS_PATH}/chroma/save`,
      { data: 1, baseUpdatedAt: null },
    ],
    [
      "a save over 512 KB",
      `${PROGRESS_PATH}/chroma/save`,
      save("x".repeat(600_000), null),
    ],
  ])("refuses %s", async (_name, path, body) => {
    const { call, cookie } = await signedUp("ada@example.com");
    const res = await call(...put(cookie, path, body));
    expect(res.status).toBeGreaterThanOrEqual(400);
    const read = await call(`${PROGRESS_PATH}/chroma`, { headers: { cookie } });
    expect(await read.json()).toEqual({ slots: {} });
  });

  it("records plays and deletes everything on request", async () => {
    const { db, call, cookie } = await signedUp("ada@example.com");
    const headers = { "content-type": "application/json", cookie };
    const play = await call(PLAYS_PATH, {
      method: "POST",
      headers,
      body: JSON.stringify({ game: "chroma", seconds: 90, result: "won" }),
    });
    expect(play.status).toBe(200);
    await call(...put(cookie, `${PROGRESS_PATH}/chroma/save`, save(1, null)));
    const rows = () =>
      (
        db
          .prepare(
            `SELECT (SELECT count(*) FROM play) + (SELECT count(*) FROM progress) AS n`,
          )
          .get() as { n: number }
      ).n;
    expect(rows()).toBe(2);

    const gone = await call(PROGRESS_PATH, { method: "DELETE", headers });
    expect(gone.status).toBe(200);
    expect(rows()).toBe(0);
  });
});
