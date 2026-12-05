import { TICK_RATE, UNITS } from "../../balance";
import { freeSeats, isLoaded } from "../../transport";
import type { Command, Faction, Unit, World } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import type { AirliftContext } from "./context";
import { valueOf, type Island } from "./islands";
import {
  newLift,
  type Lift,
  type AirliftMemo,
  type LiftPhase,
  type Point,
} from "./memo";
import type { Recruits } from "./recruits";
import {
  CONDOR_SEATS,
  SQUAD_VALUE,
  type Targets,
  type LiftTrip,
} from "./targets";
import { noteLiftThreats } from "./threats";
import { AIRLIFT } from "./tuning";

/** Everything a Condor's lift reads or writes in one pass. */
export interface LiftEnv {
  w: World;
  faction: Faction;
  s: AiState;
  m: AirliftMemo;
  ctx: AirliftContext;
  home: Point;
  islands: readonly Island[];
  targets: Targets;
  recruits: Recruits;
  cmds: Command[];
}

/** The Condors the airlift flies: not one on a Goliath's lift (an order to it would redirect or set down the Goliath). */
export function airliftCondors(ctx: AirliftContext): Unit[] {
  return ctx.mine
    .filter(
      (u) =>
        u.kind === "condor" && u.order.type !== "lift" && !ctx.skip?.has(u.id),
    )
    .sort((a, b) => a.id - b.id);
}

/** Step every Condor's lift one pass. */
export function flyLifts(env: LiftEnv, condors: readonly Unit[]): void {
  const { w, m } = env;
  for (const id of [...m.lifts.keys()])
    if (!w.units.has(id)) m.lifts.delete(id);
  for (const c of condors) {
    let lift = m.lifts.get(c.id);
    if (!lift) {
      lift = newLift(c.hp, w.tick);
      m.lifts.set(c.id, lift);
    }
    const trip = new CondorTrip(env, c, lift);
    switch (lift.phase) {
      case "home":
        atHome(trip);
        break;
      case "boarding":
        boarding(trip);
        break;
      case "outbound":
        outbound(trip);
        break;
      case "return":
        coming(trip);
        break;
    }
  }
}

/** One Condor's lift and the moves every phase shares. */
class CondorTrip {
  constructor(
    readonly e: LiftEnv,
    readonly c: Unit,
    readonly L: Lift,
  ) {}

  setPhase(p: LiftPhase): void {
    if (this.L.phase !== p) this.L.since = this.e.w.tick;
    this.L.phase = p;
  }

  cargo(): number {
    return valueOf(this.c.passengers ?? []);
  }

  /** Call the squads off and back to waiting at home. */
  standDown(): void {
    this.L.target = null;
    this.setPhase("home");
  }

  goHome(): void {
    const { c, e } = this;
    if (
      dist(c.x, c.y, e.home.x, e.home.y) > 2 &&
      (c.order.type === "idle" || c.order.type === "move")
    )
      e.cmds.push({
        type: "move",
        faction: e.faction,
        unitIds: [c.id],
        x: e.home.x,
        y: e.home.y,
      });
  }

  launch(trip: LiftTrip): void {
    const { c, e, L } = this;
    L.target = trip.it.l.id;
    L.drop = trip.drop;
    L.waypoint = trip.waypoint;
    L.launchHp = c.hp;
    L.squads = (c.passengers ?? []).map((p) => p.id);
    e.m.lastLaunch = e.w.tick;
    if (trip.waypoint)
      e.cmds.push({
        type: "move",
        faction: e.faction,
        unitIds: [c.id],
        x: trip.waypoint.x,
        y: trip.waypoint.y,
      });
    else
      e.cmds.push({
        type: "unload",
        faction: e.faction,
        unitIds: [c.id],
        x: trip.drop.x,
        y: trip.drop.y,
      });
    this.setPhase("outbound");
  }

  turnBack(threat: boolean): void {
    const { c, e, L } = this;
    if (threat) noteLiftThreats(e.w, e.m, c, L.drop, e.ctx.seen);
    L.turnedBack = e.w.tick;
    L.target = null;
    e.cmds.push({
      type: "move",
      faction: e.faction,
      unitIds: [c.id],
      x: e.home.x,
      y: e.home.y,
    });
    this.setPhase("return");
  }

  /** Has it lost enough HP since launch to abort? */
  hurt(): boolean {
    return this.c.hp < this.L.launchHp - UNITS.condor.hp * AIRLIFT.abortLoss;
  }

  /** Send the Condor's squads to board it, waiting `boardBy` ticks from now at most. */
  callToBoard(squads: number[], boardBy: number): void {
    const { c, e, L } = this;
    L.squads = squads;
    L.boardBy = boardBy;
    e.cmds.push({
      type: "board",
      faction: e.faction,
      unitIds: squads,
      carrierId: c.id,
    });
    this.setPhase("boarding");
  }
}

const launchOpen = (e: LiftEnv): boolean =>
  e.w.tick >= AIRLIFT.from[e.s.difficulty] * TICK_RATE &&
  !e.ctx.threatened &&
  e.w.tick - e.m.lastLaunch >= AIRLIFT.every[e.s.difficulty] * TICK_RATE;

function atHome(t: CondorTrip): void {
  if (isLoaded(t.c)) loadedAtHome(t);
  else emptyAtHome(t);
}

/** A lift that turned back (or a Condor that came with a squad aboard): go again, or set them down. */
function loadedAtHome(t: CondorTrip): void {
  const { c, e, L } = t;
  const started = e.w.tick >= AIRLIFT.from[e.s.difficulty] * TICK_RATE;
  if (e.w.tick - L.turnedBack < AIRLIFT.retry * TICK_RATE || !started) {
    t.goHome();
    return;
  }
  const trip =
    c.order.type === "unload" ? null : e.targets.pick(c, t.cargo(), c.id);
  if (trip) t.launch(trip);
  else if (
    e.w.tick - L.since > AIRLIFT.idleUnload * TICK_RATE &&
    dist(c.x, c.y, e.home.x, e.home.y) <= 3 &&
    c.order.type === "idle"
  )
    e.cmds.push({ type: "unload", faction: e.faction, unitIds: [c.id] }); // nothing wants them: they walk
  else t.goHome();
}

function emptyAtHome(t: CondorTrip): void {
  const { c, e } = t;
  // flying in (the free replacement) or back from a drop: home first
  if (c.order.type !== "idle" || dist(c.x, c.y, e.home.x, e.home.y) > 6) {
    t.goHome();
    return;
  }
  if (!launchOpen(e)) return;
  if (e.recruits.free().length === 0) boardSurplus(t);
  else boardRecruits(t);
}

/** Nobody free at home: a secured island's spare squads, flown on to where they're short. */
function boardSurplus(t: CondorTrip): void {
  const { c, e } = t;
  const spare = e.recruits.surplus();
  if (!spare) return;
  const trip = e.targets.pick(c, valueOf(spare.squads), c.id);
  if (!trip || trip.it === spare.it) return;
  t.L.target = trip.it.l.id;
  const wait =
    dist(c.x, c.y, spare.it.l.x, spare.it.l.y) / UNITS.condor.speed +
    AIRLIFT.boardTimeout;
  e.cmds.push({
    type: "move",
    faction: e.faction,
    unitIds: [c.id],
    x: spare.it.l.x,
    y: spare.it.l.y,
  });
  t.callToBoard(
    spare.squads.map((u) => u.id),
    e.w.tick + Math.round(wait * TICK_RATE),
  );
}

/** Squads waiting at home board for the best relay. */
function boardRecruits(t: CondorTrip): void {
  const { c, e } = t;
  const potential = valueOf(e.recruits.free().slice(0, CONDOR_SEATS));
  const trip = e.targets.pick(c, potential, c.id);
  if (!trip) return;
  const want = Math.min(
    CONDOR_SEATS,
    Math.max(1, Math.ceil(e.targets.deficit(trip.it, c.id) / SQUAD_VALUE)),
  );
  const picks = e.recruits.take(want);
  if (picks.length === 0) return;
  t.L.target = trip.it.l.id;
  t.callToBoard(
    picks.map((u) => u.id),
    e.w.tick + AIRLIFT.boardTimeout * TICK_RATE,
  );
}

function boarding(t: CondorTrip): void {
  const { c, e, L } = t;
  const inHold = (c.passengers ?? []).map((p) => p.id);
  const walking = L.squads.filter((id) => {
    const u = e.w.units.get(id);
    return !!u && u.order.type === "board" && u.order.carrierId === c.id;
  });
  for (const id of walking) e.ctx.used.add(id);
  const late = e.w.tick > L.boardBy;
  L.squads = [...inHold, ...walking];
  const stopWalkers = () => {
    if (walking.length > 0)
      e.cmds.push({ type: "stop", faction: e.faction, unitIds: walking });
  };
  if (e.ctx.threatened) {
    stopWalkers();
    if (inHold.length > 0)
      e.cmds.push({ type: "unload", faction: e.faction, unitIds: [c.id] });
    t.standDown();
    return;
  }
  if (walking.length > 0 && !late && freeSeats(c) > 0) return;
  stopWalkers();
  if (inHold.length === 0) {
    t.standDown();
    return;
  }
  const trip = e.targets.pick(c, t.cargo(), c.id);
  if (trip) t.launch(trip);
  else t.standDown(); // nothing wants them now: they wait aboard (and walk if it stays that way)
}

function outbound(t: CondorTrip): void {
  const { c, e, L } = t;
  if (!isLoaded(c)) {
    // down: the squads hold the island (garrisons); home for the next load
    L.target = null;
    L.squads = [];
    e.cmds.push({
      type: "move",
      faction: e.faction,
      unitIds: [c.id],
      x: e.home.x,
      y: e.home.y,
    });
    t.setPhase("return");
    return;
  }
  if (t.hurt()) {
    t.turnBack(true);
    return;
  }
  const it = e.islands.find((x) => x.l.id === L.target);
  if (!it || notWorthIt(t, it)) {
    if (it && it.theirs.length > 0)
      noteLiftThreats(e.w, e.m, c, L.drop, e.ctx.seen);
    const trip = e.targets.pick(c, t.cargo(), c.id);
    if (trip) t.launch(trip);
    else t.turnBack(false);
    return;
  }
  const wp = L.waypoint;
  if (wp && c.order.type === "move" && dist(c.x, c.y, wp.x, wp.y) > 1.5) return; // on the flank leg
  if (c.order.type !== "unload") {
    // over the waypoint (or knocked off course): straight in from here
    L.waypoint = null;
    const drop = L.drop ?? { x: it.l.x, y: it.l.y };
    e.cmds.push({
      type: "unload",
      faction: e.faction,
      unitIds: [c.id],
      x: drop.x,
      y: drop.y,
    });
  }
}

/** Is the target no longer needed, or no longer within our means? Then another relay from here, or home. */
function notWorthIt(t: CondorTrip, it: Island): boolean {
  const { c, e } = t;
  if (e.targets.deficit(it, c.id) <= 0) return true;
  return (
    it.guard > 0 &&
    valueOf(it.ours) + e.targets.inbound(it.l.id, c.id) + t.cargo() <
      it.guard * AIRLIFT.edge
  );
}

function coming(t: CondorTrip): void {
  const { c, e } = t;
  if (c.order.type === "unload") return; // setting squads down at home
  if (dist(c.x, c.y, e.home.x, e.home.y) <= 3 && c.order.type === "idle")
    t.setPhase("home");
  else t.goHome();
}
