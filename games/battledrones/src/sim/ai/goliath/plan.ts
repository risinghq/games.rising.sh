// The plan: a Goliath's phase and the pass that drives them.
import { canWalk, goliathsOf, isAnchored } from "../../goliath";
import { type Command, type Faction, type World } from "../../types";
import type { AiState } from "../commander";
import { keepEscorts } from "./escorts";
import { prune } from "./holds";
import { loveMood, loveStep } from "./love";
import { byId } from "./measures";
import { memo, type Plan } from "./memory";
import { type GoliathContext } from "./sites";
import { goliathStep } from "./step";

function newPlan(w: World): Plan {
  return {
    phase: "muster",
    since: w.tick,
    site: null,
    next: "muster",
    escorts: [],
    harvesters: [],
    outposts: [],
    carriers: [],
    launchHp: [],
    waypoint: null,
    lifting: false,
    liftTick: 0,
    origin: null,
    landing: null,
    noLift: -1e9,
    tries: 0,
    moved: -1e9,
    checked: w.tick,
  };
}

/**
 * One decision pass for our Goliaths: pick sites, walk or fly there, dig in,
 * hold, move on, walk with a wave, fall back; escorts with them. Call after
 * the threat response and home defence, before the other tactics.
 */
export function planGoliaths(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: GoliathContext,
): Command[] {
  const cmds: Command[] = [];
  const m = memo(s);
  prune(w, faction, m);
  const goliaths = goliathsOf(w, faction).sort(byId);
  if (goliaths.length === 0) return cmds;
  // with no HQ (lost, or Nomads) one Goliath is the base: the first dug in (else the first);
  // any other plays as if the HQ stood
  const base = ctx.hasHq ? null : (goliaths.find(isAnchored) ?? goliaths[0]!);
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
    if (!(love && loveStep(w, faction, g, plan, gctx, love, cmds)))
      goliathStep(w, faction, s, g, plan, gctx, m, cmds);
    ctx.used.add(g.id);
    keepEscorts(w, faction, s, g, plan, gctx, cmds);
  }
  return cmds;
}
