import { ACCOUNT_PATH, AUTH_PATH } from "@rising/account/shared";
import { createAuth } from "./auth.ts";
import { handleProgress, isProgressPath } from "./progress.ts";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  BETTER_AUTH_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const auth = () =>
      createAuth({
        database: env.DB,
        secret: env.BETTER_AUTH_SECRET,
        baseURL: url.origin,
      });
    if (url.pathname.startsWith(`${AUTH_PATH}/`))
      return auth().handler(request);
    if (isProgressPath(url.pathname)) {
      const session = await auth().api.getSession({ headers: request.headers });
      return handleProgress(request, env.DB, session?.user.id ?? null);
    }
    if (
      url.pathname === ACCOUNT_PATH ||
      url.pathname.startsWith(`${ACCOUNT_PATH}/`)
    )
      return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
