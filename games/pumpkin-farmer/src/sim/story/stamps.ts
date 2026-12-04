// Stamps: recorded silently in Wave 1.
import { own } from '../util.js';
import type { State, Ctx } from '../types.js';

// ------------------------------------------------------------ [foundation] stamps (recorded silently in Wave 1)
export function stamp(s: State, ctx: Ctx, id: string) {
  const st = s.story.stamps;
  if (own(st, id)) return false;
  st[id] = { y: s.clock.year, d: s.clock.day };
  ctx.emit({ type: 'stamp', id });
  return true;
}
