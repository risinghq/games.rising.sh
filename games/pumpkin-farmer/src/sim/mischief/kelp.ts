// Old Moss's tips and year 1's otter kelp, through the queue.
import { fireNow } from "../events.js";
import { alive } from "../giant.js";
import { find } from "../pokes.js";
import { MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { State, Ctx } from "../types.js";
import { toast } from "./ctx.js";

// ------------------------------------------------------------ Old Moss's tips and year 1's otter kelp, through the queue
// (f-notes: track A routes them through ctx.moment). A tip is due (giant.tipDue) -> a 'tip' moment, the lowest prio: it
// says its line when a quiet window comes. Year 1's kelp (Aug 18) is the otter's delivery, a delight moment that never
// waits behind chatter and is never lost (its drop fires it).
export function kelpDue(s: State) {
  const d = s.clock.day,
    at0 = s.weather.script?.kelp,
    g = s.giant;
  if (
    s.clock.year !== 1 ||
    at0 == null ||
    d < at0 ||
    s.events.year.kelp ||
    !s.unlocks.feed ||
    !g ||
    !alive(g)
  )
    return false;
  return !(g.creaking && s.story.beats["giant.creak"] === undefined); // never on a creak Old Moss has yet to explain
}
export function otterKelp(s: State, ctx: Ctx) {
  if (s.events.year.kelp || !fireNow(s, ctx, "kelp")) return;
  if (find(s, ctx, "bottle", { mine: true }))
    toast(ctx, ML.otter.bottle, "sparkle", "event"); // (part of the beat showing)
}
