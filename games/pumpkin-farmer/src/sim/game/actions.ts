// Actions: the core handlers, the modules' handlers and dispatch.
import { T } from "../tuning.js";
import { keys } from "../util.js";
import { MODULES } from "../modules.js";
import * as story from "../story.js";
import type { Prefs } from "../state.js";
import type {
  OutEvent,
  State,
  Ctx,
  Action,
  ActionOf,
  ActionType,
  ActionResult,
  AfterHooks,
  ActionHandlers,
} from "../types.js";
import { isBlocked } from "./clock.js";
import { clean, fail, ok } from "./core.js";
import { isSpecies } from "./create.js";
import { makeCtx } from "./ctx.js";
import { beginDay, beginYear, setPhase } from "./phases.js";
import { speedRules, syncSub } from "./speed.js";

// ------------------------------------------------------------ actions
const isPref = (s: State, k: string | undefined): k is keyof Prefs =>
  k != null && k in s.prefs;

const CORE = {
  "clock/speed": (s, a) => {
    if (a.speed == null || !speedRules(s).speeds.includes(a.speed))
      return fail("that speed is not available now");
    s.clock.speed = a.speed;
    if (a.speed) s.clock.prevSpeed = a.speed;
    return ok;
  },
  "clock/pause": (s, a) => {
    const c = s.clock,
      paused = c.speed === 0;
    if (a.on === false || (a.on == null && paused)) {
      if (!paused) return ok;
      const r = speedRules(s).speeds;
      c.speed = r.includes(c.prevSpeed) ? c.prevSpeed : 1;
    } else if (!paused) {
      c.prevSpeed = c.speed === T.clock.skip ? 1 : c.speed;
      c.speed = 0;
    }
    return ok;
  },
  // { to }: a day to stop at even if nothing else stops it first (the Next-stop chip's stop); without it, the next thing
  "clock/skip": (s, a) => {
    if (!speedRules(s).skip) return fail("Skip is not available now");
    s.clock.speed = T.clock.skip;
    s.clock.skipTo =
      typeof a.to === "number" && Number.isFinite(a.to) && a.to > s.clock.day
        ? a.to
        : null;
    return ok;
  },
  // [foundation] a hands-on close-up (track E's layer): the clock holds and lessons wait while it is open. The verb's own
  // action (patch/hunt, giant/start) is dispatched before hands/close.
  "hands/open": (s, a) => {
    if (s.clock.hands) return fail("a close-up is already open");
    if (
      isBlocked(s) ||
      !(s.clock.phase === "grow" || s.clock.phase === "october")
    )
      return fail("not now");
    s.clock.hands = { verb: String(a.verb || "hands"), at: s.clock.clock1x };
    return ok;
  },
  "hands/close": (s) => {
    if (!s.clock.hands) return fail("no close-up is open");
    s.clock.hands = null;
    return ok;
  },
  "newgame/set": (s, a, ctx) => {
    if (s.clock.phase !== "newgame") return fail("the farm is already set up");
    if (a.species != null) {
      if (!isSpecies(a.species)) return fail("unknown species");
      s.meta.species = a.species;
    }
    if (a.surname != null)
      s.meta.surname = clean(a.surname, 18) || s.meta.surname;
    if (a.farmName != null)
      s.meta.farmName = clean(a.farmName, 32) || story.DEFAULT_FARM;
    ctx.emit({ type: "meta" });
    return ok;
  },
  "newgame/start": (s, _a, ctx) => {
    if (s.clock.phase !== "newgame") return fail("already started");
    setPhase(s, ctx, "grow");
    beginDay(s, ctx);
    return ok;
  },
  "winter/beginYear": (s, _a, ctx) => {
    if (s.clock.phase !== "winter") return fail("not winter yet");
    beginYear(s, ctx);
    return ok;
  },
  "prefs/set": (s, a) => {
    if (!isPref(s, a.key)) return fail("unknown setting");
    s.prefs[a.key] = !!a.value;
    return ok;
  },
} satisfies ActionHandlers;
const HANDLERS: ActionHandlers = { ...CORE };
function register<K extends ActionType>(type: K, h: ActionHandlers[K]) {
  if (HANDLERS[type]) throw new Error(`game: action ${type} declared twice`);
  HANDLERS[type] = h;
}
for (const m of MODULES)
  for (const type of keys(m.actions ?? {})) register(type, m.actions?.[type]);

export type DispatchResult = ActionResult & { events: OutEvent[] };

function handle<K extends ActionType>(s: State, a: ActionOf<K>, ctx: Ctx) {
  const h: ActionHandlers[K] = HANDLERS[a.type];
  return h?.(s, a, ctx);
}
function after<K extends ActionType>(
  s: State,
  a: ActionOf<K>,
  r: ActionResult,
  ctx: Ctx,
) {
  // in module order (D's Firsts listen to card/answer and giant/measure, A's startle to world/poke)
  for (const m of MODULES) {
    const hook: AfterHooks[K] = m.after?.[a.type];
    hook?.(s, a, r, ctx);
  }
}

// Apply one player (or bot) action. Never throws on bad input: returns { ok: false, reason }.
export function dispatch(s: State, a: Action): DispatchResult {
  const out: OutEvent[] = [];
  if (!Object.hasOwn(HANDLERS, a.type))
    return { ok: false, reason: `unknown action ${a.type}`, events: out };
  const ctx = makeCtx(s, out);
  const r = handle(s, a, ctx) ?? ok;
  if (r.ok) {
    after(s, a, r, ctx);
    story.runBeats(s, ctx); // an action can make a beat due ("first time the patch is dry")
  }
  syncSub(s);
  return { ...r, events: out };
}
