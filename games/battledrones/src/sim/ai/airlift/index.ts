/**
 * The commander's airlift, for maps whose Uplinks sit on islands only robot
 * infantry can take (Uplink.infantryOnly: Archipelago). Every Condor the side
 * has (its starting one, the free replacement, any it builds) flies here,
 * not on harvester raids (ai/condor.ts steps aside):
 *
 * - TARGETS: island relays that are neutral, the enemy's, or ours but with
 *   nobody standing on them, scored by what they pay, how far the Condor has
 *   to fly, how exposed they are to the enemy, and what we've seen there.
 *   An enemy relay (or one their drones circle) is only landed on bringing
 *   more than what we saw there (or, unseen, a squad's worth). Easy only
 *   goes for neutral relays and its own empty ones.
 * - LIFTS: per Condor, board one or two healthy squads at home (Rocket
 *   Squads first once the enemy flies drones, Sniper Teams last), fly a
 *   route clear of the anti-air we see or remember (condor.ts
 *   airspace/route), set the squads down inside the relay's zone on its own
 *   island and fly home; turn back when taking fire.
 * - GARRISONS: our squads on an island hold its relay (they crew it: an
 *   island relay pays only while its holder's infantry stand in it). They
 *   stay out of every other tactic, and walk back into the zone after a
 *   chase; one whose relay is lost or contested stays and fights.
 * - INTERCEPTS: enemy Condors are unarmed, so the threat response never
 *   looks at them; one seen near our relays, our base or our own Condors
 *   gets our idle anti-air sent after it (Raptors from anywhere, ground
 *   units only when they can get in range). So do enemy Wasps and Hornets
 *   working over an island our squads hold (the garrison can't run).
 * - STRIKES: our own idle Wasps and Hornets clear an enemy garrison they
 *   outweigh, when nothing else covers its island with anti-air.
 *
 * Plain commands and the same fog as everyone: enemy garrisons are what we
 * see (or saw), never the relay's hidden crew state.
 */

export { AIRLIFT } from "./tuning";
export type { AirliftContext } from "./context";
export { islandRelays } from "./islands";
export { planAirlift } from "./plan";
export {
  airliftActive,
  airliftBusy,
  airliftHolds,
  airliftSquadsWanted,
  airliftWantsCondor,
  offHomeLand,
} from "./queries";
