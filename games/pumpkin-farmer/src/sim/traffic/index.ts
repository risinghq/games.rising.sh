// Cars on the road (design §7 Route 46 and parking) [motion round 2]. Pure helpers for season.js: every car the eye
// sees is a sim object with a route and a distance along it, so the renderer draws exactly what the sim decided and two
// cars are never in the same place.
//
// The road (layout ROAD) is one-way and two lanes wide: every trip comes out of Marlene in the west and goes back into
// her up the beach, without ever turning round.
//   the patch's side ('patch'): drops families off. The patch's front is open, with five spaces along it; a car pulls up
//     at the frontmost free one (the nearest, with nobody behind it) and the family steps straight out into the patch.
//   the stand's side ('stand'): picks them up. Two spaces by the stand; a car waits in the fog until its family is
//     nearly ready, comes in, pulls up at the frontmost space it can get to (nobody parked in the other in its way) and
//     waits there for them, moving up when the space ahead comes free; the next waits its turn behind. Its family walks
//     along the verge to its door wherever it is, once it's within a few steps of the pick-up, and follows it up; a car
//     whose family is at its door stops for them right there.
//   at the lane's end both sides bend north and run up the beach, side by side, into the fog behind the lighthouse (round
//     to the car park, or home).
// The beach lot (when it's open) is a row of spaces on the sand south of the lane's end, nose to the sea, down a spur
// off the patch's side that takes one car at a time. A beach-lot car ('beach') drops its family off like everyone else
// and turns down the spur into its space; to fetch them ('sand') it backs out, drives up the spur, waits for a gap to
// join the patch's side in its bend, goes on into the fog and comes round again along the stand's side.
// Rules: a car keeps 0.5 behind the car ahead (they are 1.5 long); nobody passes; a car at a space holds it until its
// family is out, or in, and cars behind wait; nobody stops on a crossing; the spur takes one car at a time; a car off
// the spur joins the road at a gap, or (once it has waited a while) when the cars that can stop for it have; folks on
// foot wait at the kerb while a car is about to pass, and cars stop for anyone already on the road.
//
// Car (JSON): { id, fam, k, r, s, v, slot, wait, t, q, bx, bz }
//   k: 'drop' (bringing a family) | 'park' (empty, off to the car park or its space on the sand) | 'fetch' (coming for
//      them) | 'home' (with them, leaving) | 'round' (empty, off the sand and round through the fog to fetch them)
//      | 'parked' (on the sand)
//   r: 'patch' | 'stand' (a side of the lane, then the beach road) | 'beach' (the patch's side, then down the spur into a
//      space on the sand) | 'sand' (out of a space, up the spur and onto the patch's side in its bend)
//   s: distance along the route ; v: distance last tick ; slot: its space on its side, or -1 ; wait: ticks standing ;
//   t: ticks it has waited to join the road off the spur ('sand') ; q: >= 0 while waiting in the fog to come in (its
//   place in that line) ; bx, bz: its space on the sand
export { pose } from "./geometry.js";
export type { Walker } from "./geometry.js";
export { BAND0, BAND1 } from "./geometry.js";
export { coming, tick } from "./tick.js";
export {
  addCar,
  carPos,
  holdsSpace,
  nearPickup,
  doorOf,
  door,
} from "./cars.js";
