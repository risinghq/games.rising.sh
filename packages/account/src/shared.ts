// Names the browser client and its modules share.

/** Where the account Worker answers; its pages live under the parent path. */
export const ACCOUNT_PATH = "/account";
export const AUTH_PATH = `${ACCOUNT_PATH}/api/auth`;
export const PROGRESS_PATH = `${ACCOUNT_PATH}/api/progress`;
export const PLAYS_PATH = `${ACCOUNT_PATH}/api/plays`;

/** The kinds of saved data a game keeps per account. */
export const SLOTS = ["save", "photos", "settings"] as const;
export type Slot = (typeof SLOTS)[number];

/** How requests leave: the page's own `fetch` unless a test supplies one. */
export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;
