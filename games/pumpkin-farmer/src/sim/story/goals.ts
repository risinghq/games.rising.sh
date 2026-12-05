// The single Next-up goal: setting it, finishing it, letting it lapse.
import { T } from "../tuning.js";
import { own } from "../util.js";
import { dayOf } from "../calendar.js";
import type {
  SimModule,
  State,
  Ctx,
  GoalOpts,
  Lapse,
  Target,
  Vars,
} from "../types.js";
import type { StoryGoal } from "../state.js";
import { markChatter } from "./beats.js";
import { quietForChatter } from "./chatter.js";
import { line, speak } from "./dialogue.js";
import { LINES } from "./lines.js";

// opts: { until (the last sim day it is worth doing), lapse: [speaker, line] or a toast line, quiet (re-targeting the
// same goal: no chime) }. A goal never goes stale (design §12): the player completes it, it re-targets, or its day passes
// and it lapses with a graceful line (goalLapse).
export function goal(
  s: State,
  ctx: Ctx,
  id: string | null,
  text?: string | null,
  target?: Target | null,
  opts: GoalOpts = {},
) {
  if (id == null) {
    if (s.story.goal) ctx.emit({ type: "goal", id: null });
    s.story.goal = null;
    return;
  }
  const lapse = opts.lapse ?? own(LAPSE, id) ?? null;
  const g: StoryGoal = {
    id,
    text: line(s, text ?? own(LINES.goals, id) ?? id),
    target: target || null,
    since: s.clock.clock1x,
    until: opts.until ?? untilOf(s, id),
    lapse,
  };
  s.story.goal = g;
  ctx.emit({ type: "goal", id, text: g.text, quiet: !!opts.quiet });
}
// Clear the goal only if it is still the one the player just completed.
export function goalDone(s: State, ctx: Ctx, id: string) {
  if (s.story.goal?.id !== id) return false;
  s.story.goal = null;
  ctx.emit({ type: "goalDone", id });
  return true;
}
// The moment for a goal has passed (its day ended, the bugs moved on, the fox made do): clear it without a "Done" and
// say so kindly. line: false for no line, a string, or [speaker, text]; default the goal's own lapse line.
export function goalLapse(s: State, ctx: Ctx, id: string, ln?: Lapse) {
  const g = s.story.goal;
  if (!g || g.id !== id) return false;
  s.story.goal = null;
  ctx.emit({ type: "goalLapse", id });
  // the kind word is chatter: said only when it keeps clear of a lesson (else the lesson itself takes over the chip)
  const L = ln === undefined ? g.lapse : ln;
  if (!L || !quietForChatter(s, ctx)) return true;
  if (Array.isArray(L)) speak(s, ctx, L[0], [L[1]]);
  else ctx.emit({ type: "toast", text: line(s, L), cls: "", icon: "next" });
  markChatter(s);
  return true;
}
// How long each year-1 Next-up goal stays worth doing, as a last sim day (inclusive). Weekend goals last their day.
function untilOf(s: State, id: string) {
  const d = s.clock.day,
    w = own(LAPSE_DAYS, id);
  if (w === "day") return d;
  if (typeof w === "string") return Math.max(d, dayOf(w));
  return w != null && w > 0 ? d + w : null;
}
// (Spring and late-summer goals lapse about halfway to the next lesson, so their line keeps clear of both.)
const LAPSE_DAYS: Record<string, number | string | undefined> = {
  marlene: 8,
  water: 6,
  kelp: 6,
  plant: T.patch.window[1],
  patchWater: 10,
  measure: 6,
  shade: T.weather.y1.heat.at(-1),
  honey: 8,
  rituals: 5,
  ringUp: "day",
  wants: "day",
  restock: "day",
  wagons: "day",
  route46: "day",
  pins: "day",
  milk: 10,
  rotate: 14,
};
const LAPSE: Record<string, Lapse> = LINES.lapse;
// The goal's day has passed: let it go gracefully (a day's end, before tomorrow's lesson sets a new one).
// A goal with a line waits for a quiet moment to say it (tomorrow, or the next lesson re-aims the chip); weekend lessons
// end with their day regardless.
export function lapseDue(s: State, ctx: Ctx, force = false) {
  const g = s.story.goal;
  if (g?.until == null || s.clock.day < g.until) return;
  const late = s.clock.day >= g.until + T.story.lapseWait; // no quiet moment came: let it go silently
  if (
    force ||
    late ||
    !g.lapse ||
    quietForChatter(s, ctx) ||
    s.clock.phase !== "grow"
  )
    goalLapse(s, ctx, g.id);
}
// Modules may declare goals: { [id]: (s, goal) => still worth doing? } (the fox made do, the joey turned up on his own);
// the current goal is checked every morning and every weekend minute, and lets go when its moment has passed.
export type GoalLive = NonNullable<SimModule["goals"]>;
const liveCache = new WeakMap<readonly SimModule[], GoalLive>();
export function goalLive(s: State, ctx: Ctx) {
  const g = s.story.goal;
  if (!g) return;
  let m = liveCache.get(ctx.modules);
  if (!m) {
    m = {};
    for (const mod of ctx.modules) Object.assign(m, mod.goals);
    liveCache.set(ctx.modules, m);
  }
  const live = own(m, g.id);
  if (live && !live(s, g)) goalLapse(s, ctx, g.id);
}

export function log(s: State, _ctx: Ctx, id: string, score = 0, v: Vars = {}) {
  s.story.log.push({
    year: s.clock.year,
    day: s.clock.day,
    id,
    score,
    vars: v,
  });
  if (s.story.log.length > 300) s.story.log.splice(0, s.story.log.length - 300);
}
export const yearLog = (s: State, year = s.clock.year) =>
  s.story.log.filter((e) => e.year === year).sort((a, b) => b.score - a.score);
