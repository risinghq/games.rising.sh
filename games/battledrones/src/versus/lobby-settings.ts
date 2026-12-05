/** The lobby's own settings: the dev URL parameters, the saved prefs, the stored rematch and the Duel tap's plan. */
import type { MicMode } from "../link/rig";
import type { BandPlan, BandRole } from "../link/transport";
import type { Faction } from "../sim/types";
import type { LoopParams } from "./loop-peer";
import { DUEL_KEY, parseRematch, type RematchPlan } from "./records";

declare const __DUEL_HASH__: string | undefined;

/** The duel build hash's first 16 bits (SOUND-DUEL.md "Build check"); 0 where the build defines none (tests). */
export const duelBuild = (): number =>
  typeof __DUEL_HASH__ === "string"
    ? parseInt(__DUEL_HASH__.slice(0, 4), 16) || 0
    : 0;

/** ?duel=loop and ?duel=relay: a practice link, no sound. */
export type PracticeMode = "loop" | "relay";

export interface DuelParams {
  /** "sound": the real thing (no ?duel, or another value). */
  mode: "sound" | PracticeMode;
  /** ?duel=relay&seat=: the role this page pairs in at once (null: Host / Join as usual). */
  seat: BandRole | null;
  /** ?duel=loop's link: &delay (3–8, rounded), &loss (0–0.9), &latency (0–2000 ms). */
  loop: LoopParams;
  /** &side=red: the side a practice page plays when it hosts (the loop's friend hosts with the other). */
  side: Faction;
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(hi, v));

/** The dev modes' URL parameters, clamped (SOUND-DUEL.md "Dev and test modes"). */
export function parseDuelParams(search: string): DuelParams {
  const q = new URLSearchParams(search);
  const d = q.get("duel");
  const mode = d === "loop" || d === "relay" ? d : "sound";
  const num = (k: string): number | null => {
    const v = q.get(k);
    if (v === null || v.trim() === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const delay = num("delay");
  const loss = num("loss");
  const latency = num("latency");
  const seat = q.get("seat");
  return {
    mode,
    seat:
      mode === "relay" && (seat === "host" || seat === "guest") ? seat : null,
    loop: {
      delay: delay === null ? null : clamp(Math.round(delay), 3, 8),
      loss: loss === null ? 0 : clamp(loss, 0, 0.9),
      latencyMs: latency === null ? 250 : clamp(latency, 0, 2000),
    },
    side: q.get("side") === "red" ? "red" : "blue",
  };
}

/** What the lobby remembers between duels. */
export interface LobbyPrefs {
  /** The band plan a host transmits in. */
  plan: BandPlan;
  micMode: MicMode;
}

const PREFS_KEY = "battledrones.duelprefs";

export function parsePrefs(raw: string | null): LobbyPrefs {
  const p: LobbyPrefs = { plan: "high", micMode: "raw" };
  try {
    const o = raw
      ? (JSON.parse(raw) as Partial<Record<keyof LobbyPrefs, unknown>> | null)
      : null;
    if (o?.plan === "low") p.plan = "low";
    if (o?.micMode === "ec") p.micMode = "ec";
  } catch {
    /* corrupt: defaults */
  }
  return p;
}

export function loadPrefs(): LobbyPrefs {
  try {
    return parsePrefs(localStorage.getItem(PREFS_KEY));
  } catch {
    return parsePrefs(null);
  }
}

export function savePrefs(p: LobbyPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

/**
 * The rematch's storage (SOUND-DUEL.md "Rematch"): sessionStorage REMATCH_KEY
 * = REMATCH_DUEL makes the next boot a duel rematch (menu/rematch.ts takes it, its
 * literals tied to these by type), and DUEL_KEY holds the rematch, written
 * by records.ts writeRematch and read here with its parseRematch.
 */
export { parseRematch } from "./records";

/** A rematch as the report's Rematch stored it: the same roles and band plan, the sides swapped (hostSide is already the new one). */
export type DuelRematch = RematchPlan;

/** The stored rematch (`take`: and forget it, so a reload after it is a plain boot). */
export function readDuelRematch(take: boolean): DuelRematch | null {
  try {
    const r = parseRematch(sessionStorage.getItem(DUEL_KEY));
    if (take) sessionStorage.removeItem(DUEL_KEY);
    return r;
  } catch {
    return null;
  }
}

/** What the Duel tap needs before the lobby exists. */
export interface DuelTap {
  /** The microphone mode to open the rig with: the lobby's setting, or the rematch's. */
  micMode: MicMode;
  /** A practice link: no rig, no guard. */
  practice: PracticeMode | null;
  /** An online duel's rematch (its room code is stored): no rig, no guard either. */
  online: boolean;
}

/** For menu/duel-entry.ts's Duel tap (`rematch`: the rematch's reconnect tap). */
export function tapPlan(rematch = false): DuelTap {
  const p = parseDuelParams(location.search);
  const stored = rematch ? readDuelRematch(false) : null;
  const micMode = stored?.micMode ?? loadPrefs().micMode;
  return {
    micMode,
    practice: p.mode === "sound" ? null : p.mode,
    online: !!stored?.room,
  };
}

/** Uniform in [0, 1) from the platform's CSPRNG: the pairing's nonces. */
export const cryptoRandom = (): number =>
  crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;
