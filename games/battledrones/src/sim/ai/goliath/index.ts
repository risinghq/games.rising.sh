/**
 * The commander's Goliaths (GOLIATH.md), and its answer to the enemy's.
 *
 * - THE GANTRY comes late and only when the side can afford it: from a
 *   personality's hour (Ironclad and Boom keenest, Rush and the air forces
 *   last, Easy never), with the income and an army to show for it, never
 *   while the base is under attack. The prerequisites it lacks are built
 *   first (commander.ts nextBuilding). Then a share of each pass's income is
 *   set aside for the next Goliath (never all of it: the army keeps being
 *   built), at the escalating price, one at a time and only a couple a match.
 * - SITES: a Goliath digs in at a rich field no drop-off serves (out of
 *   reach of the enemy's known guns), at an island relay on the island maps
 *   (two Condors fly it there: it trains the squads that crew the relay), or
 *   at a forward post toward the enemy when nothing pays better. Anchored,
 *   it is the drop-off for the harvesters sent to work its field, trains
 *   squads to stand by it and gets OUTPOSTS in its ring (a Depot that serves
 *   the field after it leaves, a Turret, a SAM site). It packs up and moves
 *   on when the field runs dry, and backs off when it is losing a fight.
 * - ESCORTS: idle army with some anti-air walks with it and stands guard at
 *   its site; Menders (ai/menders.ts) favour it when a weapon is down.
 * - LIFTS: where it can't walk (an island, or far round by ground), two
 *   Condors (none of them on a drop or an airlift trip) hook on once a route
 *   clear of anti-air is there, and fly it; anti-air turning up on the way
 *   sends it round by a flank or back where it came from, and a hurt Condor
 *   sets it down on the nearest land at once. The Condor planners never
 *   touch a Condor on a lift (liftCondors).
 * - SIEGE: Rush and Ironclad Goliaths fall in with a wave going by their
 *   post and walk a few tiles behind its lead — never alone into the
 *   enemy's base.
 * - HUNTS: enemy Goliaths are always in sight; idle units that can hurt one
 *   strike it when they outweigh what it can still fire (its Menders first,
 *   and sooner while a weapon is down), and anti-air goes for a Condor
 *   carrying one. An enemy Gantry building one is a wave's first target
 *   (commander.ts pickPriorityTarget).
 *
 * After the HQ falls (and under Nomads, which starts that way) a Goliath is
 * the base: it digs in, builds Harvesters (Nomads) and trains squads, takes
 * the harvesters' scrap, buildings go up in its ring, and it moves the base
 * on to a fresh field when its own runs dry or the ring is full. Under Robot
 * Love its Goliaths keep clear of the enemy's (a meeting is a draw), unless
 * it is plainly losing.
 */

export { GOLIATH_AI } from "./tuning";
export { threatValue } from "./measures";
export { noteHome, lostHome } from "./home";
export {
  goliathFund,
  wantGoliath,
  noteGoliathOrdered,
  wantGantry,
  noteNoRoom,
  noteGantryFailed,
} from "./economy";
export type { FundContext } from "./economy";
export type { GoliathContext } from "./sites";
export { liftCondors, liftWantsCondors } from "./condors";
export { goliathHolds } from "./holds";
export { goliathHarvest } from "./harvest";
export { outpostWanted, outpostSpot } from "./outposts";
export { goliathBarracks } from "./barracks";
export { planGoliaths } from "./plan";
export { huntGoliaths } from "./hunt";
export type { HuntContext } from "./hunt";
export {
  enemyGantryBuilds,
  enemyHqGone,
  goliathPhases,
  goliathSite,
} from "./queries";
