import { betterAuth, type BetterAuthOptions } from "better-auth";

/** Every account route lives under this path, so one Worker route covers them. */
export const ACCOUNT_PATH = "/account";
export const AUTH_PATH = `${ACCOUNT_PATH}/api/auth`;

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
