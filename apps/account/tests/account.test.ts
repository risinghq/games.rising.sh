import { AUTH_PATH } from "@rising/account";
import { getMigrations } from "better-auth/db/migration";
import { describe, expect, it } from "vitest";
import { createAuth } from "../worker/auth.ts";
import { ORIGIN, SECRET, freshDatabase, workerOver } from "./support.ts";

function post(path: string, body: unknown, cookie?: string) {
  return [
    path,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    },
  ] as const;
}

const sessionCookie = (res: Response) =>
  (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

const SIGN_UP = {
  name: "Ada",
  email: "ada@example.com",
  password: "correct horse",
};

describe("the account Worker", () => {
  it("signs a player up, recognises them by cookie and signs them out", async () => {
    const { call } = workerOver(freshDatabase());

    const up = await call(...post(`${AUTH_PATH}/sign-up/email`, SIGN_UP));
    expect(up.status).toBe(200);
    const cookie = sessionCookie(up);
    expect(cookie).not.toBe("");

    const who = await call(`${AUTH_PATH}/get-session`, { headers: { cookie } });
    const session = (await who.json()) as {
      user: { name: string; email: string };
    };
    expect(session.user).toMatchObject({
      name: "Ada",
      email: "ada@example.com",
    });

    await call(...post(`${AUTH_PATH}/sign-out`, {}, cookie));
    const after = await call(`${AUTH_PATH}/get-session`, {
      headers: { cookie },
    });
    expect(await after.json()).toBeNull();
  });

  it("signs a returning player in and refuses a wrong password", async () => {
    const { call } = workerOver(freshDatabase());
    await call(...post(`${AUTH_PATH}/sign-up/email`, SIGN_UP));

    const bad = await call(
      ...post(`${AUTH_PATH}/sign-in/email`, {
        email: SIGN_UP.email,
        password: "wrong horse",
      }),
    );
    expect(bad.status).toBe(401);
    expect(sessionCookie(bad)).toBe("");

    const good = await call(...post(`${AUTH_PATH}/sign-in/email`, SIGN_UP));
    expect(good.status).toBe(200);
    expect(sessionCookie(good)).not.toBe("");
  });

  it("refuses a second account for the same email", async () => {
    const { call } = workerOver(freshDatabase());
    await call(...post(`${AUTH_PATH}/sign-up/email`, SIGN_UP));
    const again = await call(...post(`${AUTH_PATH}/sign-up/email`, SIGN_UP));
    expect(again.status).toBeGreaterThanOrEqual(400);
  });

  it("serves the account pages from assets and nothing else", async () => {
    const { call, assets } = workerOver(freshDatabase());
    expect((await call("/account")).status).toBe(200);
    expect((await call("/account/index.html")).status).toBe(200);
    expect(assets).toEqual(["/account", "/account/index.html"]);
    expect((await call("/chroma/")).status).toBe(404);
  });

  it("has a migration that creates every table better-auth needs", async () => {
    const auth = createAuth({
      database: freshDatabase(),
      secret: SECRET,
      baseURL: ORIGIN,
    });
    const { toBeCreated, toBeAdded } = await getMigrations(auth.options);
    expect([...toBeCreated, ...toBeAdded]).toEqual([]);
  });
});
