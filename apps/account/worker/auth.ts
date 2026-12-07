import { betterAuth, type BetterAuthOptions } from "better-auth";

import { AUTH_PATH } from "@rising/account/shared";

interface AuthSettings {
  /** A D1 binding in production; any SQLite handle better-auth accepts in tests. */
  database: NonNullable<BetterAuthOptions["database"]>;
  secret: string;
  baseURL: string;
}

export function createAuth({ database, secret, baseURL }: AuthSettings) {
  return betterAuth({
    database,
    secret,
    baseURL,
    basePath: AUTH_PATH,
    emailAndPassword: { enabled: true },
    // Requests to a Worker carry the client address only in cf-connecting-ip,
    // and the rate limiter buckets on it.
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
  });
}
