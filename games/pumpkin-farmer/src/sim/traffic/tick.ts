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
  const cars = se.cars,
    n = cars.length,
    done: Car[] = [];
  // where everyone is (P[i] for cars[i]; null for cars in the fog line or parked on the sand)
  const P: (Place | null)[] = [];
  let spur: Car | null = null;
  for (let i = 0; i < n; i++) {
    const c = cars[i];
    if (!c) continue;
    const pi = c.q < 0 && c.k !== "parked" ? place(c) : null;
    P[i] = pi;
    if (pi && onSpur(c)) spur = c;
  }
  // the line in the fog: the first car for each side comes in once that side's mouth is clear (to pick up, the first
  // whose family is nearly ready)
  for (let sd = 0; sd < 2; sd++) {
    let head = -1,
      clear = true;
    for (let i = 0; i < n; i++) {
      const c = cars[i],
        pi = P[i],
        h = cars[head];
      if (!c) continue;
      if (
        c.q >= 0 &&
        side(c) === sd &&
        (!h || c.q < h.q) &&
        (sd === 0 || ready(c))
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
  assignStops(cars, P);
  for (let i = 0; i < n; i++) {
    const c = cars[i],
      p = P[i];
    if (!c || !p) continue;
    if (c.wait > 0) {
      c.wait--;
      c.v = 0;
      continue;
    }
    if (c.r === "stand" && c.k === "fetch" && ready(c, true)) {
      c.v = 0;
      continue;
    } // its family's at the door
    if (c.r === "sand" && c.s < joinS(c)) {
      // out of its space and up the spur
      if (c.s === 0) {
        if (spur && spur !== c) {
          c.v = 0;
          continue;
        }
        spur = c;
      }
      const end = joinS(c),
        step = Math.min(
          c.s < BACK ? BACKV : Math.min(BAYV, c.v + ACC),
          end - c.s,
        );
      const was = c.s;
      c.s = round3(c.s + step);
      c.v = c.s >= end ? 0 : round3(step);
      P[i] = place(c);
      if (was < BACK && c.s >= BACK) backed(c);
      continue;
    }
    let pp = p;
    if (c.r === "sand" && c.s === joinS(c)) {
      // waiting at the top of the spur for a gap
      if (!joinClear(c, cars, P)) {
        c.v = 0;
        c.t++;
        if (c.t === ASK) P[i] = place(c);
        continue;
      }
      pp = { g: G_J0, ln: 0, road: true };
      P[i] = pp;
    }
    let free = room(c, pp, cars, P, walkers);
    const st = stopAhead(c, pp);
    if (st >= -1e-6) free = Math.min(free, st);
    if (c.r === "beach") {
      free = Math.min(free, routeLen(c) - c.s); // into its space and stop
      if (c.s <= TOK_G && spur && spur !== c)
        free = Math.min(free, Math.max(0, TOK_G - 0.01 - c.s)); // wait for the spur
    }
    const v = Math.min(c.v + ACC, limit(c, pp), brakeV(free));
    const step = Math.max(0, Math.min(v, free));
    c.v = round3(step);
    c.s = round3(c.s + step);
    P[i] = place(c);
    if (c.r === "beach" && !spur && c.s > TOK_G) spur = c;
    if (c.slot >= 0 && Math.abs(st - step) < 1e-3) atStop(c);
    else if (c.s >= routeLen(c) - 1e-3) done.push(c);
  }
  return done;
}
