// A line of dialogue that may also raise the Next-up goal.
import type { State, Ctx, SayOpts } from "../types.js";
import { speak } from "./dialogue.js";
import { goal } from "./goals.js";

export function say(
  s: State,
  ctx: Ctx,
  speaker: string,
  lines: string | string[],
  opts: SayOpts = {},
) {
  const id = speak(s, ctx, speaker, lines, opts);
  if (opts.goal)
    goal(s, ctx, opts.goal.id, opts.goal.text, opts.goal.target, opts.goal);
  return id;
}
