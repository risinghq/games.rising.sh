import { ACCOUNT_PATH, AUTH_PATH } from "@rising/account";
import { createAuth } from "./auth.ts";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  BETTER_AUTH_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith(`${AUTH_PATH}/`)) {
      const auth = createAuth({
        database: env.DB,
        secret: env.BETTER_AUTH_SECRET,
        baseURL: url.origin,
      });
      return auth.handler(request);
    }
    if (
      url.pathname === ACCOUNT_PATH ||
      url.pathname.startsWith(`${ACCOUNT_PATH}/`)
    )
      return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
