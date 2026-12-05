/**
 * What the next boot skips into, and the invite links a boot can carry.
 *
 * sessionStorage holds the rematch token the end screen's Rematch leaves ("1", "spectate", "daily", "op:<id>", a
 * sound duel's "duel", a four-player battle's "ffa"). The duel's records.ts owns the key and the duel's token; the
 * menu may import the duel's types only, so these literals are tied to them by type (and tests/versus-rematch.test.ts
 * reads them).
 */
import type * as DuelLobby from "../versus/lobby";

const REMATCH_KEY: typeof DuelLobby.REMATCH_KEY = "battledrones.rematch";
const DUEL_REMATCH: typeof DuelLobby.REMATCH_DUEL = "duel";
const DUEL_PLAN_KEY: typeof DuelLobby.DUEL_KEY = "battledrones.duel";
/** The four-player rematch token (src/ffa/feed.ts stores it with the host's plan). */
const FFA_REMATCH = "ffa";

export const DUEL_UPDATE =
  "A new version is ready: reload this phone (and your friend's)";

/** The token this boot was asked to skip into, taken once. */
export function takeRematchToken(): string | null {
  try {
    const token = sessionStorage.getItem(REMATCH_KEY);
    sessionStorage.removeItem(REMATCH_KEY);
    return token;
  } catch {
    return null;
  }
}

export const isDuelRematch = (token: string | null): boolean =>
  token === DUEL_REMATCH;
export const isFfaRematch = (token: string | null): boolean =>
  token === FFA_REMATCH;

/** A duel rematch stored for this boot is an online one (its plan has a relay room): no rig, no link mode. */
export function onlineRematch(): boolean {
  try {
    const plan = JSON.parse(
      sessionStorage.getItem(DUEL_PLAN_KEY) ?? "null",
    ) as { room?: unknown } | null;
    return typeof plan?.room === "string";
  } catch {
    return false;
  }
}

/**
 * An online duel's invite link (`#vs=<code>`, net-transport.ts inviteUrl): the room code, or null. The duel
 * chunk checks it again (parseInvite); this only decides whether the menu offers to join.
 */
export function inviteCode(): string | null {
  const m = /^#vs=([0-9A-HJKMNP-TV-Z]{6,16})$/i.exec(location.hash);
  return m ? m[1]!.toUpperCase() : null;
}

/** A four-player battle's invite link (`#ffa=<code>-<seat>`, ffa/protocol.ts ffaInviteUrl): the code and seat, or null. */
export function ffaInvite(): { code: string; seat: number } | null {
  const m = /^#ffa=([0-9A-HJKMNP-TV-Z]{8})-([1-3])$/i.exec(location.hash);
  return m ? { code: m[1]!.toUpperCase(), seat: Number(m[2]) } : null;
}
