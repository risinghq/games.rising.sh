// The plan: a Goliath's phase and the pass that drives them.
import { TICK_RATE } from '../../balance';
import { canWalk, goliathsOf, isAnchored } from '../../goliath';
import { type Command, type Faction, type World } from '../../types';
import type { AiState } from '../commander';
import { keepEscorts } from './escorts';
import { prune } from './holds';
import { loveMood, loveStep } from './love';
import { byId } from './measures';
import { memo, type Memo, type Phase, type Plan, type Site } from './memory';
import { type GoliathContext } from './sites';
import { step } from './step';
import { GOLIATH_AI } from './tuning';


export function newPlan(w: World): Plan {
  return {
    phase: "muster", since: w.tick, site: null, next: "muster", escorts: [], harvesters: [], outposts: [], carriers: [], launchHp: [],
    waypoint: null, lifting: false, liftTick: 0, origin: null, landing: null, noLift: -1e9, tries: 0, moved: -1e9, checked: w.tick
  };
}

export function setPhase(w: World, plan: Plan, p: Phase): void {
  if (plan.phase !== p) plan.since = w.tick;
  if (plan.phase !== p && (p === "dig" || p === "pack")) plan.outposts = []; // (a new stay, or the end of one)
  plan.phase = p;
  plan.tries = 0;
}

/** Give up on a site for a while (no way there, no room, taken). */
export function avoidSite(w: World, m: Memo, site: Site | null): void {
  if (!site) return;
  const p = site.field ?? site.at;
  m.avoid.push({ x: p.x, y: p.y, until: w.tick + GOLIATH_AI.avoid * TICK_RATE });
}

/**
 * One decision pass for our Goliaths: pick sites, walk or fly there, dig in,
 * hold, move on, walk with a wave, fall back; escorts with them. Call after
 * the threat response and home defence, before the other tactics.
 */
export function planGoliaths(w: World, faction: Faction, s: AiState, ctx: GoliathContext): Command[] {
  const cmds: Command[] = [];
  const m = memo(s);
  prune(w, faction, m);
  const goliaths = goliathsOf(w, faction).sort(byId);
  if (goliaths.length === 0) return cmds;
  // with no HQ (lost, or Nomads) one Goliath is the base: the first dug in (else the first);
  // any other plays as if the HQ stood
  const base = ctx.hasHq ? null : goliaths.find(isAnchored) ?? goliaths[0]!;
  const love = loveMood(w, ctx, goliaths);
  for (const g of goliaths) {
    let plan = m.plans.get(g.id);
    if (!plan) {
      plan = newPlan(w);
      m.plans.set(g.id, plan);
    }
    const gctx = base && g.id !== base.id ? { ...ctx, hasHq: true } : ctx;
    if (ctx.used.has(g.id) && canWalk(g)) {
      keepEscorts(w, faction, s, g, plan, gctx, cmds);
      continue; // (dodging a reticle)
    }
    if (!(love && loveStep(w, faction, g, plan, gctx, love, cmds))) step(w, faction, s, g, plan, gctx, m, cmds);
    ctx.used.add(g.id);
    keepEscorts(w, faction, s, g, plan, gctx, cmds);
  }
  return cmds;
}
