// Shared constants, the module hooks, Skip's stop rule and the yearly reseed.
import { dayOf } from "../calendar.js";
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { MODULES } from "../modules.js";
import type { OutEvent, State, ActionResult, SimModule } from "../types.js";

// `chatter` is flavour only (Old Moss's tips): when a line lands moves with the dialogue's timing, and must never move the
// giant's or the weather's dice
const STREAMS = [
  "weather",
  "crowd",
  "patch",
  "giant",
  "genetics",
  "events",
  "rivals",
  "misc",
  "chatter",
];
export const BEAT_PHASES = new Set([
  "newgame",
  "weighoff",
  "halloween",
  "winter",
]);
export const OCT1 = dayOf("Oct 1");
export const EVE_MINUTE = 1260; // 9 pm on Sun Oct 25
export const r3 = (x: number) => Math.round(x * 1000) / 1000;
export const r6 = (x: number) => Math.round(x * 1e6) / 1e6; // weekend ticks are 1/6 s: kept fine, then squared to r3 at day end
export const ok: ActionResult = { ok: true };
export const fail = (reason: string): ActionResult => ({ ok: false, reason });
export const clean = (x: unknown, n: number) =>
  String(x ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
// The modules' hooks of one kind, in list order. The clock calls these every day and every weekend minute: walking only
// the modules that have the hook keeps each call site monomorphic (and skips ten optional calls a minute).
const hooks = <K extends "dayStart" | "dayEnd" | "tick" | "phase">(h: K) =>
  MODULES.flatMap((m) => {
    const fn = m[h];
    return fn ? [fn] : [];
  }) as NonNullable<SimModule[K]>[];
export const HOOKS = {
  dayStart: hooks("dayStart"),
  dayEnd: hooks("dayEnd"),
  tick: hooks("tick"),
  phase: hooks("phase"),
};
// Out-events that end a Skip (plan §2.1): a Road stop reached (a planned row went in), a delight that puts up a ✦ pin, a BIG
// first, and anything that says stop: true (a moment with stop, for one). Cards, beats, threats and notables stop it too.
export const stopsSkip = (ev: OutEvent) =>
  (ev.type === "moment" && ev.stop) ||
  ev.type === "road" ||
  (ev.type === "event" && ev.cls === "delight" && !!ev.pin) ||
  (ev.type === "first" && !!ev.big);

// Streams are reseeded every year from hash(seed, year, name): weather, crowd arrivals and rivals never depend on
// what the player did, which gives common random numbers for bot A/B tests and stops save-scumming the reveal.
export function reseed(s: State) {
  for (const n of STREAMS) s.rng[n] = makeRng(hash32(s.seed, s.clock.year, n));
}
