import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Fetcher } from "@rising/account";
import worker, { type Env } from "../worker/index.ts";

// vite does not know node:sqlite, so load it the way node does.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");

export const SECRET = "x".repeat(32);
export const ORIGIN = "https://games.rising.sh";

// Vitest runs from the package root. import.meta.url is not a file URL under happy-dom.
const migration = readFileSync("migrations/0001_auth.sql", "utf8");

/** A SQLite handle holding the schema D1 holds after migrations. */
export function freshDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec(migration);
  return db;
}

/** The Worker as Cloudflare calls it, with a D1-shaped SQLite handle. */
export function workerOver(db: unknown) {
  const assets: string[] = [];
  const env = {
    DB: db,
    BETTER_AUTH_SECRET: SECRET,
    ASSETS: {
      fetch: async (request: Request) => {
        assets.push(new URL(request.url).pathname);
        return new Response("asset");
      },
    },
  } as unknown as Env;
  const call = (path: string, init?: RequestInit) =>
    worker.fetch(new Request(`${ORIGIN}${path}`, init), env);
  return { call, assets };
}

/** What a browser does for the page: same origin, and it keeps the cookie. */
export function browserFetcher(call: ReturnType<typeof workerOver>["call"]) {
  let cookie = "";
  const fetcher: Fetcher = async (path, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", ORIGIN);
    if (cookie) headers.set("cookie", cookie);
    const res = await call(path, { ...init, headers });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0] ?? "";
    return res;
  };
  return fetcher;
}
