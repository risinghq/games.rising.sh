// Following: speed limits, who stops where, and room to join and pull in.
import type { Car } from "../state.js";
import {
  ASK,
  BAND0,
  BAND1,
  BAYV,
  BENDV,
  C,
  CROSS,
  CRUISE,
  DEC,
  G_J0,
  G_JOIN,
  G_SPUR,
  HALF,
  JOIN,
  SANDV,
  SPACE,
  joinS,
  laneOf,
  pose,
  side,
  spaceX,
  spaces,
  stopG,
  type Place,
  type Walker,
} from "./geometry.js";

// The fastest step this tick from which a car can still brake to a stop within `free` (this step plus v²/2DEC after it).
export const brakeV = (free: number) =>
  free > 0 ? -DEC / 2 + Math.sqrt((DEC * DEC) / 4 + 2 * DEC * free) : 0;
// How fast a car may go here: cruising on the lane, easing round the bend, a little slower up the beach, crawling on the
// spur.
export function limit(c: Car, p: Place) {
  if (p.ln === 2 || (c.r === "beach" && c.s > G_SPUR)) return BAYV;
  if (c.r === "sand" && c.s < joinS(c) + JOIN.L) return BAYV;
  const L = laneOf(side(c)),
    g = p.g;
  if (c.r === "beach")
    return Math.min(
      CRUISE,
      Math.sqrt(BAYV * BAYV + 2 * DEC * Math.max(0, G_SPUR - g)),
    );
  return g < L.L1
    ? Math.min(CRUISE, Math.sqrt(BENDV * BENDV + 2 * DEC * (L.L1 - g)))
    : g < L.L1 + L.A
      ? BENDV
      : SANDV;
}
// The distance to this car's space, or (still waiting for one) to its side's front space: nobody who needs to stop
// drives past the spaces.
const wants = (c: Car) => c.k === "drop" || c.k === "fetch";
export function stopAhead(c: Car, p: Place) {
  const S = spaces(side(c));
  if (!wants(c) || p.ln === 2 || p.g > stopG(spaceX(S, 0)) + 1e-3)
    return Infinity;
  return stopG(spaceX(S, c.slot >= 0 ? c.slot : 0)) - c.s;
}
// Spaces go to the cars that want one in the order they come up their side: the frontmost free space they can still
// stop at, so the cars behind can get to theirs; or, dropping off with nobody behind, the nearest. A pick-up may wait a
// while for its family, so one never takes a space with another car parked short of it.
export function assignStops(cars: Car[], P: (Place | null)[]) {
  for (let sd = 0; sd < 2; sd++) {
    const S = spaces(sd),
      free = S.map(() => true),
      want: Car[] = [];
    let last = Infinity;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i],
        pi = P[i];
      if (!c || side(c) !== sd) continue;
      if (c.slot >= 0) free[c.slot] = false;
      if (c.q >= 0) last = Math.min(last, -1);
      else if (pi && pi.ln === sd) last = Math.min(last, pi.g);
      if (
        c.slot < 0 &&
        wants(c) &&
        pi &&
        pi.ln === sd &&
        pi.g <= stopG(spaceX(S, 0)) + 1e-3
      )
        want.push(c);
    }
    // picking up: a car waiting at the back space moves up to the front one when it comes free, so the next can pull in
    if (sd === 1)
      for (const c of cars) {
        if (side(c) !== 1 || c.slot < 1 || c.k !== "fetch" || !free[c.slot - 1])
          continue;
        if (
          cars.some(
            (o) =>
              o !== c &&
              side(o) === 1 &&
              o.q < 0 &&
              o.s > c.s &&
              o.s < stopG(spaceX(S, c.slot - 1)) + SPACE,
          )
        )
          continue; // nobody in the way
        free[c.slot] = true;
        c.slot--;
        free[c.slot] = false;
      }
    if (!want.length) continue;
    want.sort((a, b) => b.s - a.s);
    for (const c of want) {
      // one it can stop at (and, picking up, get to)
      const ok = (f: boolean, i: number) =>
        f &&
        stopG(spaceX(S, i)) - c.s >= (c.v * c.v) / (2 * DEC) - 1e-3 &&
        (sd === 0 || !free.some((g, m) => !g && spaceX(S, m) < spaceX(S, i)));
      const k =
        sd === 0 && c.s <= last ? free.findLastIndex(ok) : free.findIndex(ok);
      if (k < 0) break;
      c.slot = k;
      free[k] = false;
    }
  }
}
// A car off the spur joins the patch's side when there's a gap: nobody at the join, and nobody coming round the bend
// who'd get there before it's in. Once it has asked (waited a while), it goes as soon as everyone coming has stopped
// for it or gone by.
const JOINT = Math.ceil(JOIN.L / BAYV) + 2;
export function joinClear(c: Car, cars: Car[], P: (Place | null)[]) {
  const asked = c.t >= ASK;
  for (let j = 0; j < cars.length; j++) {
    const q = P[j],
      o = cars[j];
    if (
      !q ||
      !o ||
      !q.road ||
      q.ask ||
      q.ln !== 0 ||
      o === c ||
      o.r === "beach" ||
      q.g >= G_JOIN + SPACE
    )
      continue;
    if (q.g > G_J0 - SPACE + 0.01) return false;
    if (
      q.g + (asked ? o.v + (o.v * o.v) / (2 * DEC) : o.v * JOINT) >
      G_J0 - SPACE + 0.01
    )
      return false;
  }
  return true;
}
// How far a car may go before it must stop: behind the car ahead on its side, short of a crossing it can't get across,
// short of anyone on foot on the road ahead.
export function room(
  c: Car,
  p: Place,
  cars: Car[],
  P: (Place | null)[],
  walkers: Walker[],
) {
  if (!p.road || p.ln === 2) return Infinity; // on the spur: nothing else is there
  let free = Infinity,
    lead: Car | null = null;
  for (let j = 0; j < cars.length; j++) {
    const q = P[j],
      o = cars[j];
    if (!q || !o || !q.road || q.ln !== p.ln || o === c || q.g <= p.g) continue;
    const d = q.g - p.g - SPACE;
    if (q.ask && d < (c.v * c.v) / (2 * DEC)) continue; // too close to stop for a car waiting to join: go on by
    if (d < free) {
      free = d;
      lead = o;
    }
  }
  const L = laneOf(p.ln);
  // keep the crossings clear: don't drive onto one without room to get off it again (behind a car that has stopped)
  if (p.g < L.L1 && !(lead && lead.v > 0.1 && lead.wait === 0)) {
    for (const [a, b] of CROSS) {
      const near = a - p.g,
        far = b - p.g;
      if (near >= -1e-6 && near < free && free < far) free = near;
    }
  }
  // folks on foot on the road ahead (crossing at the gates; your farmer on an errand)
  if (!walkers.length || p.g > L.L1 + L.A) return free;
  const ps = pose(c, c.s),
    dx = Math.cos(ps.yaw),
    dz = -Math.sin(ps.yaw);
  for (const w of walkers) {
    if (w.id === c.fam || w.z <= BAND0 || w.z >= BAND1) continue;
    const rx = w.x - ps.x,
      rz = w.z - ps.z,
      d = rx * dx + rz * dz,
      sd = Math.abs(rx * dz - rz * dx);
    if (sd < C.lat && d > -HALF && d < HALF + C.look)
      free = Math.min(free, Math.max(0, d - HALF - 0.35));
  }
  return free;
}
