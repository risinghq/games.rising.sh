/**
 * Orders → Commands (AGENT-BATTLES.md "Orders"). An agent writes the sim's
 * own command vocabulary without the faction (and in its own frame), plus a
 * few shortcuts: unit selectors ("idle army", "all stinger", "army near
 * 30,25"), "build" with or without a spot, "produce" at whichever building
 * makes the unit. Each order comes back "ok" or with the reason it was
 * refused, in the HUD's words (buildingBlocker, unitBlocker,
 * placementBlocker, calldownBlocker).
 *
 * Orders are checked against a staged copy of the world — the state the
 * side saw this round with its own earlier orders already applied — so a
 * second "produce" sees the scrap the first one spent. The commands that
 * come out carry the side's faction and true map coordinates; the arena
 * applies them at the first tick of the next stretch of play.
 */
export { BUILDING_KINDS, UNIT_KINDS, buildingKindOf, isArmy, unitKindOf } from "./names";
export { parseOrders } from "./parse";
export { selectUnits } from "./select";
export { suggestSpot } from "./spot";
export type { BuildIntent, OrderBatch } from "./types";
