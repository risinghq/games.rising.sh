// The lift: Condors carrying a Goliath where it cannot walk.
import { TICK_RATE, UNITS } from '../../balance';
import { canWalk } from '../../goliath';
import { canCarry } from '../../lift';
import { rulesOf } from '../../rules';
import { isLoaded } from '../../transport';
import { type Command, type Faction, type Unit, type World } from '../../types';
import { dist, passable, sideFrame } from '../../world';
import type { AiState } from '../commander';
import { route } from '../condor';
import { aaSources, aaStrengthAt, type Sighting } from '../intel';
import { freeCondors } from './condors';
import { type Memo, type P, type Plan } from './memory';
import { avoidSite, setPhase } from './plan';
import { chooseSite, type GoliathContext } from './sites';
import { GOLIATH_AI } from './tuning';


/** Anti-air (Flak-weighted) the lift reckons with along a straight leg: clear when nothing above GOLIATH_AI.liftAa covers it. */
export function liftAirspace(w: World, faction: Faction, seen: readonly Sighting[]) {
  const sources = aaSources(w, faction, seen);
  // (under Robot Love a lift never flies within loveGap of an enemy Goliath: a meeting is a draw)
  const love = rulesOf(w).robotLove ? seen.filter((e) => e.kind === "goliath") : [];
  const covered = (x: number, y: number) =>
    aaStrengthAt(sources, x, y) > GOLIATH_AI.liftAa || love.some((e) => dist(e.x, e.y, x, y) < GOLIATH_AI.loveGap);
  const clear = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.ceil(dist(ax, ay, bx, by)));
    for (let i = 1; i <= n; i++) if (covered(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  };
  return { covered, clear };
}

/** The nearest ground a Goliath can stand on to (x, y), within 12 tiles (frame order for ties), or null. */
export function nearestLand(w: World, faction: Faction, p: P): P | null {
  const fr = sideFrame(w, faction);
  const q = fr.toFrame(p);
  let best: P | null = null;
  let bestD = Infinity;
  for (let dy = -12; dy <= 12; dy++)
    for (let dx = -12; dx <= 12; dx++) {
      const fx = Math.floor(q.x) + dx;
      const fy = Math.floor(q.y) + dy;
      if (fx < 0 || fy < 0 || fx >= w.width || fy >= w.height) continue;
      const [tx, ty] = fr.tile(fx, fy, 1);
      if (!passable(w, tx, ty, "ground")) continue;
      const d = dist(fx + 0.5, fy + 0.5, q.x, q.y);
      if (d >= bestD - 1e-9) continue;
      bestD = d;
      best = { x: tx + 0.5, y: ty + 0.5 };
    }
  return best;
}

/**
 * The lift, step by step: pack up if dug in; hold two free Condors (more are
 * built: liftWantsCondors); hook on once the way there is clear of anti-air;
 * fly (by a flank waypoint if need be) and set down at the site; hurt on the
 * way, or anti-air turning up on the route, set down on the nearest land at
 * once. Orders go to the Goliath (lift.ts routes them), never to a Condor
 * still hooking on (that would call the lift off).
 */
export function liftStep(w: World, faction: Faction, s: AiState, g: Unit, plan: Plan, ctx: GoliathContext, m: Memo, cmds: Command[]): void {
  const gs = g.goliath!;
  const lift = gs.lift;
  // carried with nowhere to go yet (a Goliath Armada start): a site first, flown to, rather
  // than down where it hangs (each picks clear of the sites the others took)
  if (lift?.phase === "carrying" && !plan.site && !plan.landing && !lift.setDown) {
    plan.site = chooseSite(w, faction, s, g, ctx, m);
    if (plan.site) setPhase(w, plan, "lift");
  }
  const site = plan.site;
  const release = () => {
    plan.carriers = [];
    plan.launchHp = [];
    plan.lifting = false;
    plan.origin = null;
    plan.landing = null;
    plan.waypoint = null;
  };
  if (!lift) {
    if (plan.lifting) {
      // set down (or the lift was called off, or a Condor went down): walk the rest, or think again
      release();
      if (site && dist(g.x, g.y, site.at.x, site.at.y) <= 3 && canWalk(g)) {
        setPhase(w, plan, "march");
        cmds.push({ type: "move", faction, unitIds: [g.id], x: site.at.x, y: site.at.y });
        plan.moved = w.tick;
      } else setPhase(w, plan, "muster");
      return;
    }
    if (!site) {
      release();
      setPhase(w, plan, "muster");
      return;
    }
    if (gs.mode === "anchored" || gs.mode === "anchoring") {
      cmds.push({ type: "packUp", faction, unitIds: [g.id] });
      return;
    }
    if (gs.mode !== "walking") return;
    const late = w.tick - plan.since > GOLIATH_AI.liftWait * TICK_RATE;
    const giveUp = () => {
      avoidSite(w, m, site);
      release();
      plan.noLift = w.tick + GOLIATH_AI.liftRetry * TICK_RATE;
      setPhase(w, plan, "muster");
    };
    // a clear way there first (the Condors are only held once there is one: the airlift needs them)
    const { covered, clear } = liftAirspace(w, faction, ctx.seen);
    const wp = covered(site.at.x, site.at.y) ? undefined : route(w, g, site.at, clear);
    if (wp === undefined) {
      plan.carriers = [];
      if (late) giveUp();
      return;
    }
    // hold two Condors
    plan.carriers = plan.carriers.filter((id) => {
      const c = w.units.get(id);
      return !!c && canCarry(c) && !isLoaded(c);
    });
    if (plan.carriers.length < 2)
      for (const c of freeCondors(w, faction, s, g, m)) {
        if (plan.carriers.length >= 2) break;
        if (!plan.carriers.includes(c.id)) plan.carriers.push(c.id);
      }
    if (plan.carriers.length < 2) {
      if (late) giveUp();
      return;
    }
    cmds.push({ type: "lift", faction, unitIds: [...plan.carriers], goliathId: g.id });
    plan.lifting = true;
    plan.origin = { x: g.x, y: g.y };
    plan.landing = null;
    plan.liftTick = w.tick;
    plan.launchHp = plan.carriers.map((id) => w.units.get(id)!.hp);
    plan.waypoint = wp;
    return;
  }
  // it's ours to steer now: the lift's own Condors
  plan.lifting = true;
  if (plan.carriers.length < 2) plan.carriers = [...lift.carriers];
  if (lift.phase === "hooking") {
    if (w.tick - plan.liftTick > GOLIATH_AI.liftHook * TICK_RATE) {
      // the Condors never got there: call it off (a stop to a Condor still hooking on does)
      cmds.push({ type: "stop", faction, unitIds: [...lift.carriers] });
      avoidSite(w, m, site);
      release();
      setPhase(w, plan, "muster");
    }
    return;
  }
  // carrying: called off already? Down where it was sent
  const setDownAt = (p: P) => {
    if (!(lift.setDown && lift.dest && dist(lift.dest.x, lift.dest.y, p.x, p.y) < 0.5))
      cmds.push({ type: "unload", faction, unitIds: [g.id], x: p.x, y: p.y });
  };
  if (plan.landing) {
    setDownAt(plan.landing);
    return;
  }
  // (each against its own HP at launch: the sim may hook the pair on the other way round)
  const hurt = lift.carriers.some((id) => {
    const c = w.units.get(id);
    return !c || c.hp < (plan.launchHp[plan.carriers.indexOf(id)] ?? UNITS.condor.hp) - UNITS.condor.hp * GOLIATH_AI.liftAbort;
  });
  const { covered, clear } = liftAirspace(w, faction, ctx.seen);
  const goal = site?.at ?? null;
  /** Call it off: down at `p` (or, nothing given, the nearest land) and think again. */
  const callOff = (p: P | null) => {
    const to = p ?? nearestLand(w, faction, g);
    avoidSite(w, m, site);
    plan.waypoint = null;
    if (!to) {
      cmds.push({ type: "move", faction, unitIds: [g.id], x: ctx.hqC.x, y: ctx.hqC.y }); // (open sea all round: head home)
      return;
    }
    plan.landing = to;
    setDownAt(to);
  };
  // hurt (a Condor going down drops it): down on the nearest land, now
  if (hurt || !goal) {
    callOff(null);
    return;
  }
  // anti-air at the site, or no clear way on from here: back where it came from (or the nearest land)
  if (plan.waypoint && !(clear(g.x, g.y, plan.waypoint.x, plan.waypoint.y) && clear(plan.waypoint.x, plan.waypoint.y, goal.x, goal.y)))
    plan.waypoint = null;
  if (!plan.waypoint && (covered(goal.x, goal.y) || !clear(g.x, g.y, goal.x, goal.y))) {
    const wp = covered(goal.x, goal.y) ? undefined : route(w, g, goal, clear);
    if (wp) plan.waypoint = wp;
    else {
      const back = plan.origin && clear(g.x, g.y, plan.origin.x, plan.origin.y) ? plan.origin : null;
      callOff(back);
      return;
    }
  }
  if (lift.setDown) return; // on its way down at the site
  if (plan.waypoint) {
    if (dist(g.x, g.y, plan.waypoint.x, plan.waypoint.y) > 1.5) {
      if (!lift.dest || dist(lift.dest.x, lift.dest.y, plan.waypoint.x, plan.waypoint.y) > 0.5)
        cmds.push({ type: "move", faction, unitIds: [g.id], x: plan.waypoint.x, y: plan.waypoint.y });
      return;
    }
    plan.waypoint = null;
  }
  cmds.push({ type: "unload", faction, unitIds: [g.id], x: goal!.x, y: goal!.y });
}
