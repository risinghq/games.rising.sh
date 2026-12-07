import { AUTH_PATH, type Fetcher } from "./shared.ts";

export interface Account {
  id: string;
  name: string;
  email: string;
}

export const pageFetch: Fetcher = (path, init) => fetch(path, init);

/** The signed-in account, or null for a visitor or an unreachable Worker. */
export async function currentAccount(
  fetcher: Fetcher = pageFetch,
): Promise<Account | null> {
  try {
    const res = await fetcher(`${AUTH_PATH}/get-session`);
    const body = (await res.json()) as { user?: Account } | null;
    if (!res.ok || !body?.user) return null;
    const { id, name, email } = body.user;
    return { id, name, email };
  } catch {
    return null;
  }
}
