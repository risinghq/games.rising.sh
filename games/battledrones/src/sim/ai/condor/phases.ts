import { TICK_RATE, UNITS } from "../../balance";
import { rulesOf } from "../../rules";
import { isLoaded } from "../../transport";
import { dist } from "../../world";
import { airspace } from "./airspace";
import { guarded } from "./drop-plan";
import {
  CAPACITY,
  aboard,
  cargo,
  fly,
  goHome,
  hurt,
  turnBack,
  unloadHome,
  wayIn,
  type Flight,
} from "./flight";
import { known, noteDropThreats, setDropPhase } from "./memo";
import { planRaiders } from "./raiders";
import { recruits } from "./recruits";
import { CONDOR_AI } from "./tuning";

/** Idle at home: board squads once a drop is due and a way in exists. */
export function phaseReady(f: Flight): void {
  const { w, m, ctx, condor, cmds } = f;
  if (isLoaded(condor)) {
    setDropPhase(m, "loaded", w.tick);
    return;
  }
  goHome(f);
  const from = rulesOf(w).startUnits.includes("condor")
    ? CONDOR_AI.airborneFrom
    : CONDOR_AI.from;
  if (
    ctx.threatened ||
    w.tick < from * TICK_RATE ||
    w.tick - m.lastDrop < CONDOR_AI.every * TICK_RATE
  )
    return;
  if (condor.order.type !== "idle") return;
  const picks = recruits(condor, ctx, CAPACITY);
  if (picks.length === 0) return;
  // no way in from here (every approach covered or held): the squads stay on the ground
  // (reckoned as a full load: more squads are called aboard as they come free)
  const value =
    (picks.reduce((v, u) => v + UNITS[u.kind].cost, 0) * CAPACITY) /
    picks.length;
  if (!wayIn(f, value)) return;
  m.squads = picks.map((u) => u.id);
  for (const id of m.squads) ctx.used.add(id);
  cmds.push({
    type: "board",
    faction: f.faction,
    unitIds: m.squads,
    carrierId: condor.id,
  });
  setDropPhase(m, "boarding", w.tick);
}

/** Squads walk up the ramp; fly with a full hold, or whoever is aboard once the wait runs out. */
export function phaseBoarding(f: Flight): void {
  const { w, m, ctx, condor, cmds, faction } = f;
  const inHold = aboard(f);
  const walking = m.squads.filter((id) => {
    const u = w.units.get(id);
    return !!u && u.order.type === "board" && u.order.carrierId === condor.id;
  });
  const late = w.tick - m.since > CONDOR_AI.boardTimeout * TICK_RATE;
  // seats still free: call up whoever has come free since
  const free = CAPACITY - inHold.length - walking.length;
  if (free > 0 && !late && !ctx.threatened) {
    const more = recruits(condor, ctx, free).map((u) => u.id);
    if (more.length > 0) {
      for (const id of more) ctx.used.add(id);
      cmds.push({
        type: "board",
        faction,
        unitIds: more,
        carrierId: condor.id,
      });
      walking.push(...more);
    }
  }
  m.squads = [...inHold, ...walking];
  const stopWalkers = () => {
    if (walking.length > 0)
      cmds.push({ type: "stop", faction, unitIds: walking });
  };
  if (ctx.threatened) {
    // the base needs everyone: off the ramp
    stopWalkers();
    if (inHold.length > 0) unloadHome(f);
    else setDropPhase(m, "ready", w.tick);
    m.lastDrop = w.tick;
  } else if (inHold.length >= CAPACITY || (inHold.length > 0 && late)) {
    stopWalkers();
    setDropPhase(m, "loaded", w.tick);
  } else if (inHold.length === 0 && (walking.length === 0 || late)) {
    stopWalkers();
    m.lastDrop = w.tick; // try again later
    setDropPhase(m, "ready", w.tick);
  }
}

/** Loaded at home: wait for a clear way in, then launch. */
export function phaseLoaded(f: Flight): void {
  const { w, m, ctx, condor } = f;
  if (!isLoaded(condor)) {
    setDropPhase(m, "ready", w.tick);
    return;
  }
  if (condor.order.type !== "idle") return;
  if (
    ctx.threatened ||
    m.turnedBack ||
    w.tick - m.since > CONDOR_AI.waitTimeout * TICK_RATE
  ) {
    unloadHome(f); // (squads a Condor turned back with walk from here)
    m.turnedBack = false;
    return;
  }
  const plan = wayIn(f, cargo(f));
  if (!plan) return; // no clear way in yet: wait
  m.squads = aboard(f);
  m.launchHp = condor.hp;
  fly(f, plan);
}

/** Flying round a flank waypoint: re-check the way in over it, then drop. */
export function phaseTransit(f: Flight): void {
  const { w, m, condor } = f;
  if (!isLoaded(condor)) {
    setDropPhase(m, "return", w.tick);
    return;
  }
  if (hurt(f)) {
    turnBack(f); // taking fire on the way out
    return;
  }
  const wp = m.waypoint;
  if (
    wp &&
    dist(condor.x, condor.y, wp.x, wp.y) > 1.5 &&
    condor.order.type === "move"
  )
    return;
  const plan = wayIn(f, cargo(f));
  if (plan) fly(f, plan);
  else turnBack(f);
}

/** Flying in to unload: watch the landing zone, and send the squads on once they are down. */
export function phaseDrop(f: Flight): void {
  const { w, m, ctx, condor, cmds, faction, home } = f;
  if (!isLoaded(condor)) {
    // down: the squads go for the harvesters (or after the wave they were flown up to), the Condor heads home
    const landed = m.squads.filter((id) => w.units.has(id));
    m.squads = [];
    m.lastDrop = w.tick;
    if (m.goal) {
      for (const id of landed) ctx.used.add(id);
      if (landed.length > 0)
        cmds.push({
          type: "attackMove",
          faction,
          unitIds: landed,
          x: m.goal.x,
          y: m.goal.y,
        });
    } else {
      m.raiders = landed;
      m.raidUntil = w.tick + CONDOR_AI.raid * TICK_RATE;
      planRaiders(w, faction, m, ctx, cmds);
    }
    cmds.push({
      type: "move",
      faction,
      unitIds: [condor.id],
      x: home.x,
      y: home.y,
    });
    setDropPhase(m, "return", w.tick);
  } else if (condor.order.type !== "unload") {
    setDropPhase(m, "loaded", w.tick); // knocked off course (a dodge): plan again
  } else if (condor.order.hover < 0 && hurt(f)) {
    turnBack(f); // taking fire on the way in
  } else if (condor.order.hover < 0 && m.drop) {
    // still on the way in: is the landing zone held, or under anti-air, by what we
    // see now? Then pick another way in, or go home. (Not the way there: what
    // covers that is mostly fighters passing by — taking fire is hurt()'s call.
    // Enemies round a lift to the front are the wave's business, not a trap.)
    const enemies = known(w, faction, m);
    const lz = m.drop;
    if (
      (!m.goal && guarded(enemies, cargo(f), lz)) ||
      airspace(w, faction, enemies).covered(lz.x, lz.y)
    ) {
      noteDropThreats(w, faction, m, condor);
      const plan = wayIn(f, cargo(f));
      if (plan) fly(f, plan);
      else turnBack(f);
    }
  }
}

/** Empty Condor flying home. */
export function phaseReturn(f: Flight): void {
  const { w, m, condor, home } = f;
  if (condor.order.type === "unload") return; // setting squads down at home
  if (
    condor.order.type === "idle" &&
    dist(condor.x, condor.y, home.x, home.y) <= 2.5
  )
    setDropPhase(m, isLoaded(condor) ? "loaded" : "ready", w.tick);
  else goHome(f);
}
