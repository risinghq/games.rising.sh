// The skunks.
import { MISCHIEF_LINES as ML } from '../lines-mischief.js';
import type { State, Ctx } from '../types.js';
import { M, endVisit, toast } from './ctx.js';

// ------------------------------------------------------------ the skunks
export function skunkStartle(s: State, ctx: Ctx) {
  const v = s.mischief.visit;
  if (v?.id !== 'skunk_shade') return false;
  s.mischief.skunkedUntil = s.clock.day + M.skunks.skunkedDays;
  ctx.emit({ type: 'mischief/startle', x: v.x, z: v.z });
  endVisit(s, ctx, 'startle');
  toast(ctx, ML.skunks.startle, 'alert', 'warn');
  toast(ctx, ML.skunks.skunked, 'sparkle', '');
  return true;
}
