// Stepping through the day: go, advance, finish, and what entering a step does.
import { pick } from '../rng.js';
import { deactivate, isActive } from '../events.js';
import * as giant from '../giant.js';
import type { State, Ctx, SayOpts } from '../types.js';
import type { WeighoffStep } from '../state.js';
import { L, STAGE_OF, hrng } from './ctx.js';
import { enterDawn, enterInspect, enterLift, enterPretty, enterWatch, enterWeigh } from './enter.js';
import { settle } from './results.js';

// ------------------------------------------------------------ stepping through the day
export function go(s: State, ctx: Ctx, i: number) {
  const wo = s.weighoff;
  wo.i = i;
  const st = wo.steps[i];
  if (!st) return;
  wo.stage = STAGE_OF[st.k];
  enter(s, ctx, st);
  ctx.emit({ type: 'weighoff/stage', stage: wo.stage, step: st.k, i });
}
export function advance(s: State, ctx: Ctx) {
  const wo = s.weighoff, i = wo.i + 1;
  if (i >= wo.steps.length) { finish(s, ctx); ctx.setPhase('halloween'); return; }
  go(s, ctx, i);
}
export function finish(s: State, ctx: Ctx) {
  const wo = s.weighoff;
  wo.stage = 'done';
  if (isActive(s, 'swarm') && s.patch?.swarm?.spot === 'weighmasterHat') { deactivate(s, 'swarm'); s.patch.swarm = null; ctx.emit({ type: 'patch/swarm', state: 'gone' }); }
}

export const say = (ctx: Ctx, who: string, lines: string | string[], opts?: SayOpts) => ctx.say(who, Array.isArray(lines) ? lines : [lines], opts);
export const mainPlant = (s: State) => giant.entries(s)[0] ?? null;

// What entering a step does: lines, the step's own data, the sim state it changes.
export function enter(s: State, ctx: Ctx, st: WeighoffStep) {
  switch (st.k) {
    case 'eve':
      // year 1: Old Moss's foreshadow is beat #24 (BEATS below). Later years: a line, then (maybe) the Night Watch.
      if (s.clock.year > 1) say(ctx, 'moss', s.weighoff.heist ? L.eve.uneasy : pick(hrng(s, 'eve'), L.eve.later));
      ctx.emit({ type: 'weighoff/giggle', y1: s.clock.year === 1 });
      return;
    case 'watch': return enterWatch(s, st);
    case 'dawn': return enterDawn(s, ctx);
    case 'arrive': ctx.emit({ type: 'weighoff/arrive' }); return;
    case 'welcome':
      // year 1 is beat #25 (the Mayor emcees, then the Weighmaster, and the HEAVE goal); later years vary the lines
      if (s.clock.year > 1) {
        const r = hrng(s, 'welcome');
        say(ctx, 'mayor', pick(r, L.mayorOpen));
        say(ctx, 'weighmaster', pick(r, L.wmOpen));
      }
      return;
    case 'lift': return enterLift(s, ctx, st);
    case 'inspect': return enterInspect(s, ctx, st);
    case 'pretty': return enterPretty(s, ctx, st);
    case 'weigh': return enterWeigh(s, ctx, st);
    case 'results': settle(s, ctx, st);
  }
}
