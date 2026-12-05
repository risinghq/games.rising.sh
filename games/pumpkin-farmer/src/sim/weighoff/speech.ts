// What the weigh-off's steps say, and whose plant is on the scale.
import * as giant from "../giant.js";
import type { State, Ctx, SayOpts } from "../types.js";

export const say = (
  ctx: Ctx,
  who: string,
  lines: string | string[],
  opts?: SayOpts,
) => ctx.say(who, Array.isArray(lines) ? lines : [lines], opts);
export const mainPlant = (s: State) => giant.enterable(s)[0] ?? null;
