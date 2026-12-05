// Making cars and reading where they are.
import { ROAD } from "../layout.js";
import type { Car, Family, Season } from "../state.js";
import { round3 } from "../util.js";
import {
  BACK,
  BAND0,
  BAND1,
  W,
  pose,
  side,
  spaceX,
  spaces,
  stopG,
} from "./geometry.js";

// ------------------------------------------------------------ making cars
/**
 * A new car for a family: r 'patch' or 'beach' to drop them off, 'stand' to pick them up. at: 'fog' (joins the line in
 * Marlene) or 'stop' (already standing at its side's last space, by the little gate: scripted).
 */
export function addCar(
  se: Season,
  f: Family,
  k: string,
  r: string,
  at = "fog",
  spot: { x: number; z: number } | null = null,
) {
  const c: Car = {
    id: ++se.carSeq,
    fam: f.id,
    k,
    r,
    s: 0,
    v: 0,
    slot: -1,
    wait: 0,
    t: 0,
    q: -1,
    bx: spot?.x ?? 0,
    bz: spot?.z ?? 0,
  };
  if (at === "fog") c.q = ++se.fogSeq;
  else {
    const S = spaces(side(c));
    c.slot = S.length - 1;
    c.s = stopG(spaceX(S, c.slot));
  }
  se.cars.push(c);
  return c;
}
/** Where a car is, rounded: a riding family is carried along with it. */
export function carPos(c: Car) {
  const p = pose(c, c.s);
  return { x: round3(p.x), z: round3(p.z) };
}
/** A space on the sand is taken while a car is on its way to it, in it, or still backing out of it. */
export const holdsSpace = (c: Car) =>
  c.r === "beach" || (c.r === "sand" && c.s < BACK);
/** A pick-up car within a few steps of the pick-up (at its space, or waiting its turn): its family can walk to it. */
export const nearPickup = (c: Car) => c.s >= stopG(ROAD.line);
/** The verge-side door of a pick-up car where it is now. */
export const doorOf = (c: Car) => ({
  x: round3(W + c.s - 0.3),
  z: BAND0 - 0.1,
});
/** Where a family gets out (the patch's side) or in (the stand's side) of a car standing at space k on its side. */
export const door = (r: string, k: number) =>
  r === "stand"
    ? { x: spaceX(spaces(1), k) - 0.3, z: BAND0 - 0.1 }
    : { x: spaceX(spaces(0), k) + 0.3, z: BAND1 + 0.1 };
