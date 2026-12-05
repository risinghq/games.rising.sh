// The lift: Condors carrying a Goliath where it cannot walk.
import { TICK_RATE, UNITS } from "../../balance";
import { canWalk } from "../../goliath";
import { canCarry } from "../../lift";
import { isLoaded } from "../../transport";
import type { Command, Faction, GoliathState, Unit, World } from "../../types";
import { dist, passable, sideFrame } from "../../world";
import type { AiState } from "../commander";
import { route } from "../condor";
import { liftAirspace } from "./airspace";
import { freeCondors } from "./condors";
import type { Memo, P, Plan, Site } from "./memory";
import { avoidSite, setPhase } from "./phase";
import { chooseSite, type GoliathContext } from "./sites";
import { GOLIATH_AI } from "./tuning";

type Airlift = NonNullable<GoliathState["lift"]>;
type Airspace = ReturnType<typeof liftAirspace>;

/** Everything one lift step reads and writes. */
interface LiftTurn {
  w: World;
  faction: Faction;
  s: AiState;
  g: Unit;
  plan: Plan;
  ctx: GoliathContext;
  m: Memo;
  cmds: Command[];
}

/** The nearest ground a Goliath can stand on to (x, y), within 12 tiles (frame order for ties), or null. */
function nearestLand(w: World, faction: Faction, p: P): P | null {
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
export function liftStep(
  w: World,
  faction: Faction,
  s: AiState,
  g: Unit,
  plan: Plan,
  ctx: GoliathContext,
  m: Memo,
  cmds: Command[],
): void {
  const t: LiftTurn = { w, faction, s, g, plan, ctx, m, cmds };
  const lift = g.goliath!.lift;
  // carried with nowhere to go yet (a Goliath Armada start): a site first, flown to, rather
  // than down where it hangs (each picks clear of the sites the others took)
  if (
    lift?.phase === "carrying" &&
    !plan.site &&
    !plan.landing &&
    !lift.setDown
  ) {
    plan.site = chooseSite(w, faction, s, g, ctx, m);
    if (plan.site) setPhase(w, plan, "lift");
  }
  if (lift) steer(t, lift);
  else onGround(t);
}

/** Forget the lift: its Condors, its launch and its landing. */
function release(plan: Plan): void {
  plan.carriers = [];
  plan.launchHp = [];
  plan.lifting = false;
  plan.origin = null;
  plan.landing = null;
  plan.waypoint = null;
}

/** No lift under it: just set down, or getting one (pack up, a clear way, two Condors, hook on). */
function onGround(t: LiftTurn): void {
  const { w, plan, g } = t;
  const site = plan.site;
  const gs = g.goliath!;
  if (plan.lifting) {
    landed(t, site);
    return;
  }
  if (!site) {
    release(plan);
    setPhase(w, plan, "muster");
    return;
  }
  if (gs.mode === "anchored" || gs.mode === "anchoring") {
    t.cmds.push({ type: "packUp", faction: t.faction, unitIds: [g.id] });
    return;
  }
  if (gs.mode === "walking") launch(t, site);
}

/** Set down (or the lift was called off, or a Condor went down): walk the rest, or think again. */
function landed(t: LiftTurn, site: Site | null): void {
  const { w, plan, g } = t;
  release(plan);
  if (!site || dist(g.x, g.y, site.at.x, site.at.y) > 3 || !canWalk(g)) {
    setPhase(w, plan, "muster");
    return;
  }
  setPhase(w, plan, "march");
  t.cmds.push({
    type: "move",
    faction: t.faction,
    unitIds: [g.id],
    x: site.at.x,
    y: site.at.y,
  });
  plan.moved = w.tick;
}

/** Hook two Condors on once the way to `site` is clear; waited on too long, give the site up. */
function launch(t: LiftTurn, site: Site): void {
  const { w, plan, g } = t;
  const late = w.tick - plan.since > GOLIATH_AI.liftWait * TICK_RATE;
  // a clear way there first (the Condors are only held once there is one: the airlift needs them)
  const { covered, clear } = liftAirspace(w, t.faction, t.ctx.seen);
  const wp = covered(site.at.x, site.at.y)
    ? undefined
    : route(w, g, site.at, clear);
  if (wp === undefined) plan.carriers = [];
  if (wp === undefined || !holdCarriers(t)) {
    if (late) giveUp(t, site);
    return;
  }
  t.cmds.push({
    type: "lift",
    faction: t.faction,
    unitIds: [...plan.carriers],
    goliathId: g.id,
  });
  plan.lifting = true;
  plan.origin = { x: g.x, y: g.y };
  plan.landing = null;
  plan.liftTick = w.tick;
  plan.launchHp = plan.carriers.map((id) => w.units.get(id)!.hp);
  plan.waypoint = wp;
}

/** Keep the held Condors that can still carry and top them up to two; true once two are held. */
function holdCarriers(t: LiftTurn): boolean {
  const { w, plan } = t;
  plan.carriers = plan.carriers.filter((id) => {
    const c = w.units.get(id);
    return !!c && canCarry(c) && !isLoaded(c);
  });
  if (plan.carriers.length < 2)
    for (const c of freeCondors(w, t.faction, t.s, t.g, t.m)) {
      if (plan.carriers.length >= 2) break;
      if (!plan.carriers.includes(c.id)) plan.carriers.push(c.id);
    }
  return plan.carriers.length >= 2;
}

/** No lift in time: steer clear of the site a while and think again. */
function giveUp(t: LiftTurn, site: Site): void {
  const { w, plan } = t;
  avoidSite(w, t.m, site);
  release(plan);
  plan.noLift = w.tick + GOLIATH_AI.liftRetry * TICK_RATE;
  setPhase(w, plan, "muster");
}

/** It's ours to steer now, with the lift's own Condors: hooking on, setting down, or flying on. */
function steer(t: LiftTurn, lift: Airlift): void {
  const { plan } = t;
  plan.lifting = true;
  if (plan.carriers.length < 2) plan.carriers = [...lift.carriers];
  if (lift.phase === "hooking") {
    hookTimeout(t, lift);
    return;
  }
  // carrying: called off already? Down where it was sent
  if (plan.landing) {
    setDownAt(t, lift, plan.landing);
    return;
  }
  const hurt = carrierHurt(t, lift);
  const space = liftAirspace(t.w, t.faction, t.ctx.seen);
  const goal = plan.site?.at ?? null;
  // hurt (a Condor going down drops it): down on the nearest land, now
  if (hurt || !goal) {
    callOff(t, lift, null);
    return;
  }
  if (!keepRoute(t, lift, goal, space)) return;
  if (lift.setDown) return; // on its way down at the site
  fly(t, lift, goal);
}

/** The Condors never got there: call it off (a stop to a Condor still hooking on does). */
function hookTimeout(t: LiftTurn, lift: Airlift): void {
  const { w, plan } = t;
  if (w.tick - plan.liftTick <= GOLIATH_AI.liftHook * TICK_RATE) return;
  t.cmds.push({
    type: "stop",
    faction: t.faction,
    unitIds: [...lift.carriers],
  });
  avoidSite(w, t.m, plan.site);
  release(plan);
  setPhase(w, plan, "muster");
}

/** A carrier lost (or hurt past liftAbort), each against its own HP at launch: the sim may hook the pair on the other way round. */
function carrierHurt(t: LiftTurn, lift: Airlift): boolean {
  const { plan } = t;
  return lift.carriers.some((id) => {
    const c = t.w.units.get(id);
    return (
      !c ||
      c.hp <
        (plan.launchHp[plan.carriers.indexOf(id)] ?? UNITS.condor.hp) -
          UNITS.condor.hp * GOLIATH_AI.liftAbort
    );
  });
}

/** Set down at `p`, unless the lift is already on its way down there. */
function setDownAt(t: LiftTurn, lift: Airlift, p: P): void {
  if (
    lift.setDown &&
    lift.dest &&
    dist(lift.dest.x, lift.dest.y, p.x, p.y) < 0.5
  )
    return;
  t.cmds.push({
    type: "unload",
    faction: t.faction,
    unitIds: [t.g.id],
    x: p.x,
    y: p.y,
  });
}

/** Call it off: down at `p` (or, nothing given, the nearest land) and think again. */
function callOff(t: LiftTurn, lift: Airlift, p: P | null): void {
  const { plan, g } = t;
  const to = p ?? nearestLand(t.w, t.faction, g);
  avoidSite(t.w, t.m, plan.site);
  plan.waypoint = null;
  if (!to) {
    // (open sea all round: head home)
    t.cmds.push({
      type: "move",
      faction: t.faction,
      unitIds: [g.id],
      x: t.ctx.hqC.x,
      y: t.ctx.hqC.y,
    });
    return;
  }
  plan.landing = to;
  setDownAt(t, lift, to);
}

/**
 * Keep a clear way on to `goal`: drop a waypoint anti-air now covers, flank
 * round if need be, and with no way on (or anti-air at the site) call it off
 * back where it came from (or the nearest land). False once called off.
 */
function keepRoute(
  t: LiftTurn,
  lift: Airlift,
  goal: P,
  { covered, clear }: Airspace,
): boolean {
  const { plan, g } = t;
  const wp0 = plan.waypoint;
  if (
    wp0 &&
    !(clear(g.x, g.y, wp0.x, wp0.y) && clear(wp0.x, wp0.y, goal.x, goal.y))
  )
    plan.waypoint = null;
  if (
    plan.waypoint ||
    (!covered(goal.x, goal.y) && clear(g.x, g.y, goal.x, goal.y))
  )
    return true;
  const wp = covered(goal.x, goal.y) ? undefined : route(t.w, g, goal, clear);
  if (wp) {
    plan.waypoint = wp;
    return true;
  }
  const back =
    plan.origin && clear(g.x, g.y, plan.origin.x, plan.origin.y)
      ? plan.origin
      : null;
  callOff(t, lift, back);
  return false;
}

/** Fly on to the waypoint (resent only when the lift is headed elsewhere), then set down at `goal`. */
function fly(t: LiftTurn, lift: Airlift, goal: P): void {
  const { plan, g } = t;
  const wp = plan.waypoint;
  if (wp && dist(g.x, g.y, wp.x, wp.y) > 1.5) {
    if (!lift.dest || dist(lift.dest.x, lift.dest.y, wp.x, wp.y) > 0.5)
      t.cmds.push({
        type: "move",
        faction: t.faction,
        unitIds: [g.id],
        x: wp.x,
        y: wp.y,
      });
    return;
  }
  plan.waypoint = null;
  t.cmds.push({
    type: "unload",
    faction: t.faction,
    unitIds: [g.id],
    x: goal.x,
    y: goal.y,
  });
}
