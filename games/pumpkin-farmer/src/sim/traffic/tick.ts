// The tick: cars arriving, moving and stopping.
import type { Car, Season } from "../state.js";
import { round3 } from "../util.js";
import {
  assignStops,
  brakeV,
  joinClear,
  limit,
  room,
  stopAhead,
} from "./following.js";
import {
  ACC,
  ASK,
  BACK,
  BACKV,
  BAND0,
  BAND1,
  BAYV,
  CRUISE,
  G_J0,
  HALF,
  P0,
  SPACE,
  STAND,
  TOK_G,
  joinS,
  onSpur,
  place,
  pose,
  routeLen,
  side,
  type Place,
  type Walker,
} from "./geometry.js";

// ------------------------------------------------------------ the tick
const XEND = Math.max(P0.E, STAND.E) + HALF;
/** A car is coming at x on the lane: moving, and on it or about to be (too close to stop for someone stepping out). */
export function coming(se: Season, x: number) {
  for (const c of se.cars) {
    if (c.q >= 0 || c.k === "parked" || c.v < 0.05) continue;
    const p = pose(c, c.s);
    if (p.z <= BAND0 - 0.4 || p.z >= BAND1 + 0.4 || p.x > XEND) continue;
    const rel = x - p.x;
    if (Math.abs(rel) < HALF + 0.7 || (rel > 0 && rel < HALF + 0.7 + c.v * 1.5))
      return true;
  }
  return false;
}
/** The cars on the lane this tick, and the callbacks into the caller. */
interface Lane {
  cars: Car[];
  /** P[i] is where cars[i] is; null for cars in the fog line or parked on the sand. */
  P: (Place | null)[];
  /** The car using the sand spur, if any: one at a time. */
  spur: Car | null;
  walkers: Walker[];
  atStop: (c: Car) => void;
  backed: (c: Car) => void;
  ready: (c: Car, door?: boolean) => boolean;
}

/** Where everyone is, and who is on the spur. */
function placeCars(lane: Lane): void {
  lane.cars.forEach((c, i) => {
    const pi = c.q < 0 && c.k !== "parked" ? place(c) : null;
    lane.P[i] = pi;
    if (pi && onSpur(c)) lane.spur = c;
  });
}

/**
 * The line in the fog: the first car for each side comes in once that side's
 * mouth is clear (to pick up, the first whose family is nearly ready).
 */
function admitHeads(lane: Lane): void {
  const { cars, P } = lane;
  for (let sd = 0; sd < 2; sd++) {
    let head = -1,
      clear = true;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i],
        pi = P[i],
        h = cars[head];
      if (!c) continue;
      if (
        c.q >= 0 &&
        side(c) === sd &&
        (!h || c.q < h.q) &&
        (sd === 0 || lane.ready(c))
      )
        head = i;
      if (pi && pi.ln === sd && pi.g < SPACE) clear = false;
    }
    const first = cars[head];
    if (first && clear) {
      first.q = -1;
      first.s = 0;
      first.v = CRUISE;
      P[head] = place(first);
    }
  }
}

/** Out of its space and up the spur; one car on the spur at a time. */
function climbSpur(lane: Lane, c: Car, i: number): void {
  if (c.s === 0) {
    if (lane.spur && lane.spur !== c) {
      c.v = 0;
      return;
    }
    lane.spur = c;
  }
  const end = joinS(c),
    step = Math.min(c.s < BACK ? BACKV : Math.min(BAYV, c.v + ACC), end - c.s);
  const was = c.s;
  c.s = round3(c.s + step);
  c.v = c.s >= end ? 0 : round3(step);
  lane.P[i] = place(c);
  if (was < BACK && c.s >= BACK) lane.backed(c);
}

/** At the top of the spur: wait for a gap, then join the road. Returns the road place, or null while waiting. */
function joinRoad(lane: Lane, c: Car, i: number): Place | null {
  if (!joinClear(c, lane.cars, lane.P)) {
    c.v = 0;
    c.t++;
    if (c.t === ASK) lane.P[i] = place(c);
    return null;
  }
  const pp: Place = { g: G_J0, ln: 0, road: true };
  lane.P[i] = pp;
  return pp;
}

/** How far the car may go: the car ahead, the stop, and on the beach its space and the spur. */
function freeRoad(lane: Lane, c: Car, pp: Place): { free: number; st: number } {
  let free = room(c, pp, lane.cars, lane.P, lane.walkers);
  const st = stopAhead(c, pp);
  if (st >= -1e-6) free = Math.min(free, st);
  if (c.r === "beach") {
    free = Math.min(free, routeLen(c) - c.s); // into its space and stop
    if (c.s <= TOK_G && lane.spur && lane.spur !== c)
      free = Math.min(free, Math.max(0, TOK_G - 0.01 - c.s)); // wait for the spur
  }
  return { free, st };
}

/** Drive along the road; stop at the space or finish the route. */
function driveRoad(
  lane: Lane,
  c: Car,
  i: number,
  pp: Place,
  done: Car[],
): void {
  const { free, st } = freeRoad(lane, c, pp);
  const v = Math.min(c.v + ACC, limit(c, pp), brakeV(free));
  const step = Math.max(0, Math.min(v, free));
  c.v = round3(step);
  c.s = round3(c.s + step);
  lane.P[i] = place(c);
  if (c.r === "beach" && !lane.spur && c.s > TOK_G) lane.spur = c;
  if (c.slot >= 0 && Math.abs(st - step) < 1e-3) lane.atStop(c);
  else if (c.s >= routeLen(c) - 1e-3) done.push(c);
}

/** One car's tick. */
function stepCar(lane: Lane, c: Car, i: number, p: Place, done: Car[]): void {
  if (c.wait > 0) {
    c.wait--;
    c.v = 0;
    return;
  }
  // its family's at the door
  if (c.r === "stand" && c.k === "fetch" && lane.ready(c, true)) {
    c.v = 0;
    return;
  }
  if (c.r === "sand" && c.s < joinS(c)) return climbSpur(lane, c, i);
  let pp: Place | null = p;
  if (c.r === "sand" && c.s === joinS(c)) pp = joinRoad(lane, c, i);
  if (pp) driveRoad(lane, c, i, pp, done);
}

/**
 * Move every car one tick. walkers: [{ x, z, id }] (families on foot by id, your farmer 0); a car ignores its own family.
 * Calls atStop(car) for each car standing at its space (the caller lets families out or in and sets car.wait / car.k),
 * backed(car) when a car has backed out of its space on the sand, and ready(car) to ask whether a pick-up car waiting in
 * the fog should come in yet. Returns the cars that reached the end of their route this tick.
 */
export function tick(
  se: Season,
  walkers: Walker[],
  atStop: (c: Car) => void,
  backed: (c: Car) => void,
  ready: (c: Car, door?: boolean) => boolean,
): Car[] {
  const lane: Lane = {
    cars: se.cars,
    P: [],
    spur: null,
    walkers,
    atStop,
    backed,
    ready,
  };
  const done: Car[] = [];
  placeCars(lane);
  admitHeads(lane);
  assignStops(lane.cars, lane.P);
  lane.cars.forEach((c, i) => {
    const p = lane.P[i];
    if (c && p) stepCar(lane, c, i, p, done);
  });
  return done;
}
