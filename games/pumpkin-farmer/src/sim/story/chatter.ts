// Unprompted chatter waits for a quiet window: no lesson near and no moment queued.
import type { State, Ctx } from "../types.js";
import { quietWindow } from "./beats.js";
import { momentWaiting } from "./moments.js";

// Old Moss's tips and other unprompted chatter keep clear of the lessons (design §3: one new thing at a time): not in
// the chatterGap1x after an intro, nor in the chatterGap1x before a dated one, nor while one waits for its slot, nor
// while a lesson that waits on the farm (the first dry week) says it may come any day now (its `soon(s)`).
// A moment waiting in the queue has the next window: chatter that isn't queued (a tip, a lapse line) makes way for it.
export function quietForChatter(
  s: State,
  ctx: Ctx,
  self: string | null = null,
) {
  return quietWindow(s, ctx, self) && !momentWaiting(s);
}
