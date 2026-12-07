// Saved progress and play counts, kept per account. A slot is one JSON blob the
// game owns: the server stores it and never reads inside it. The server stamps
// `updatedAt` itself, so a player's device clock cannot win a conflict.

import { PROGRESS_PATH, PLAYS_PATH, SLOTS } from "@rising/account/shared";

/** The D1 calls used here; tests supply the same shape over SQLite. */
interface Database {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results: T[] }>;
      run(): Promise<unknown>;
    };
  };
}

const MAX_DATA_BYTES = 512 * 1024;
const NAME = /^[a-z0-9-]{1,32}$/;

interface Row {
  slot: string;
  version: number;
  data: string;
  updatedAt: number;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const problem = (status: number, message: string) => json({ message }, status);

async function body(request: Request): Promise<Record<string, unknown> | null> {
  const parsed: unknown = await request.json().catch(() => null);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : null;
}

async function listSlots(db: Database, userId: string, game: string) {
  const { results } = await db
    .prepare(
      `SELECT "slot", "version", "data", "updatedAt" FROM "progress" WHERE "userId" = ? AND "game" = ?`,
    )
    .bind(userId, game)
    .all<Row>();
  return json({
    slots: Object.fromEntries(
      results.map((row) => [
        row.slot,
        {
          version: row.version,
          data: JSON.parse(row.data) as unknown,
          updatedAt: row.updatedAt,
        },
      ]),
    ),
  });
}

async function writeSlot(
  db: Database,
  userId: string,
  game: string,
  slot: string,
  request: Request,
) {
  const input = await body(request);
  if (!input) return problem(400, "Send a JSON object.");
  const { version, data, baseUpdatedAt } = input;
  if (!Number.isInteger(version) || (version as number) < 0)
    return problem(400, '"version" must be a whole number.');
  if (baseUpdatedAt !== null && !Number.isInteger(baseUpdatedAt))
    return problem(400, '"baseUpdatedAt" must be a number or null.');
  const text = JSON.stringify(data);
  if (text === undefined) return problem(400, '"data" is required.');
  if (new TextEncoder().encode(text).length > MAX_DATA_BYTES)
    return problem(413, "This save is too large.");

  const current = await db
    .prepare(
      `SELECT "slot", "version", "data", "updatedAt" FROM "progress" WHERE "userId" = ? AND "game" = ? AND "slot" = ?`,
    )
    .bind(userId, game, slot)
    .first<Row>();
  if (current && current.updatedAt !== baseUpdatedAt)
    return json(
      {
        message: "A newer save exists.",
        current: {
          version: current.version,
          data: JSON.parse(current.data) as unknown,
          updatedAt: current.updatedAt,
        },
      },
      409,
    );

  const updatedAt = Date.now();
  await db
    .prepare(
      `INSERT INTO "progress" ("userId", "game", "slot", "version", "data", "updatedAt") VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT ("userId", "game", "slot") DO UPDATE SET "version" = excluded."version", "data" = excluded."data", "updatedAt" = excluded."updatedAt"`,
    )
    .bind(userId, game, slot, version, text, updatedAt)
    .run();
  return json({ updatedAt });
}

async function recordPlay(db: Database, userId: string, request: Request) {
  const input = await body(request);
  if (!input) return problem(400, "Send a JSON object.");
  const { game, seconds, result } = input;
  if (typeof game !== "string" || !NAME.test(game))
    return problem(400, '"game" is not a game name.');
  if (
    !Number.isInteger(seconds) ||
    (seconds as number) < 0 ||
    (seconds as number) > 86400
  )
    return problem(400, '"seconds" must be a whole number up to 86400.');
  if (typeof result !== "string" || result.length > 32)
    return problem(400, '"result" must be a short string.');
  await db
    .prepare(
      `INSERT INTO "play" ("userId", "game", "seconds", "result", "playedAt") VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(userId, game, seconds, result, Date.now())
    .run();
  return json({ ok: true });
}

async function deleteAll(db: Database, userId: string) {
  await db
    .prepare(`DELETE FROM "progress" WHERE "userId" = ?`)
    .bind(userId)
    .run();
  await db.prepare(`DELETE FROM "play" WHERE "userId" = ?`).bind(userId).run();
  return json({ ok: true });
}

export const isProgressPath = (path: string) =>
  path === PLAYS_PATH ||
  path === PROGRESS_PATH ||
  path.startsWith(`${PROGRESS_PATH}/`);

/** Answers a progress or play request; a visitor with no `userId` gets 401. */
export async function handleProgress(
  request: Request,
  db: Database,
  userId: string | null,
): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (!userId) return problem(401, "Sign in first.");

  if (path === PLAYS_PATH)
    return request.method === "POST"
      ? recordPlay(db, userId, request)
      : problem(405, "Use POST.");

  const [game, slot, extra] = path.slice(PROGRESS_PATH.length + 1).split("/");
  if (extra !== undefined) return problem(404, "Not found.");
  if (!game) {
    return request.method === "DELETE"
      ? deleteAll(db, userId)
      : problem(405, "Use DELETE.");
  }
  if (!NAME.test(game)) return problem(400, "That is not a game name.");
  if (!slot)
    return request.method === "GET"
      ? listSlots(db, userId, game)
      : problem(405, "Use GET.");
  if (!(SLOTS as readonly string[]).includes(slot))
    return problem(400, `A slot is one of ${SLOTS.join(", ")}.`);
  return request.method === "PUT"
    ? writeSlot(db, userId, game, slot, request)
    : problem(405, "Use PUT.");
}
