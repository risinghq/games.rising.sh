import { isAnchored } from "../../sim/goliath";
import type { Unit, World } from "../../sim/types";
import { hqOf } from "../../sim/world";

/**
 * Is this Goliath part of its side's base? An anchored one is (a drop-off,
 * a barracks, a build ring: GOLIATH.md), and once the side's HQ has fallen
 * any Goliath is: it is the last life, so the match is lost with it. Hits on
 * a base Goliath raise the same alarms as hits on a building.
 */
export function baseGoliath(w: World, u: Unit): boolean {
  return !!u.goliath && (isAnchored(u) || !hqOf(w, u.faction));
}
