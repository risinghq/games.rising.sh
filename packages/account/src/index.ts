// The browser side of games.rising.sh sign-in. The account Worker
// (apps/account) owns the accounts and answers on this path of the same
// origin, so the session cookie rides along and a game needs no key.

/** Where the account Worker answers; its pages live under the parent path. */
export const ACCOUNT_PATH = "/account";
export const AUTH_PATH = `${ACCOUNT_PATH}/api/auth`;
export const PROGRESS_PATH = `${ACCOUNT_PATH}/api/progress`;
export const PLAYS_PATH = `${ACCOUNT_PATH}/api/plays`;

/** The kinds of saved data a game keeps per account. */
export const SLOTS = ["save", "photos", "settings"] as const;

export interface Account {
  id: string;
  name: string;
  email: string;
}

export type Outcome =
  | { ok: true; account: Account }
  | { ok: false; message: string };

/** How requests leave: the page's own `fetch` unless a test supplies one. */
export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

const pageFetch: Fetcher = (path, init) => fetch(path, init);

function post(fetcher: Fetcher, route: string, body: object) {
  return fetcher(`${AUTH_PATH}/${route}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function outcome(request: Promise<Response>): Promise<Outcome> {
  let res: Response;
  try {
    res = await request;
  } catch {
    return { ok: false, message: "Could not reach the server." };
  }
  const body = (await res.json().catch(() => null)) as {
    user?: Account;
    message?: string;
  } | null;
  if (res.ok && body?.user) {
    const { id, name, email } = body.user;
    return { ok: true, account: { id, name, email } };
  }
  return { ok: false, message: body?.message ?? "Something went wrong." };
}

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

export async function signUp(
  input: { name: string; email: string; password: string },
  fetcher: Fetcher = pageFetch,
): Promise<Outcome> {
  return outcome(post(fetcher, "sign-up/email", input));
}

export async function signIn(
  input: { email: string; password: string },
  fetcher: Fetcher = pageFetch,
): Promise<Outcome> {
  return outcome(post(fetcher, "sign-in/email", input));
}

export async function signOut(fetcher: Fetcher = pageFetch): Promise<void> {
  await post(fetcher, "sign-out", {});
}
