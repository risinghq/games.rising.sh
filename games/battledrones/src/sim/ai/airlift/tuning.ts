import type { Difficulty, StrategyName } from "../commander";

/** Every number the airlift tunes by, per difficulty or personality where it differs. */
export const AIRLIFT = {
  /** First lift boards no sooner than this (s). */
  from: { easy: 30, normal: 0, hard: 0 } as Record<Difficulty, number>,
  /** Seconds between one lift launching and the next (any Condor). */
  every: { easy: 30, normal: 4, hard: 2 } as Record<Difficulty, number>,
  /** Condors the commander runs at most (built, starting and free ones). */
  condors: { easy: 1, normal: 2, hard: 3 } as Record<Difficulty, number>,
  /** A second Condor is built no sooner than this (s). */
  secondFrom: 75,
  /** A boarding not full after this long (s) goes with whoever is aboard, or is called off. */
  boardTimeout: 25,
  /** Squads farther than this (tiles) from home aren't called to board. */
  reach: 22,
  /** Squads at least this healthy (share of max HP) are flown out. */
  minHp: 0.6,
  /** A Condor that loses this share of its max HP since launch turns back. */
  abortLoss: 0.3,
  /** A loaded Condor back home (turned back) waits this long (s) before trying again… */
  retry: 8,
  /** …and sets its squads down at home if nothing wants them for this long (s). */
  idleUnload: 30,
  /** We land on an enemy garrison only bringing this many times its value. */
  edge: 1.3,
  /** Squads are set down this far (tiles) short of the relay, on our side (inside its 2.5-tile zone). */
  landShort: 1,
  /** An enemy relay we haven't seen is guessed to hold this much (a squad). */
  guess: 110,
  /** What we saw on a relay is remembered this long (s). */
  recall: 150,
  /** Squads a relay paying at least `richPay` is crewed with (Normal, Hard); others get one. */
  richCrew: 2,
  richPay: 4,
  /** Anti-air a turned-back lift ran into is remembered this long (s), within this radius (tiles). */
  threatRecall: 90,
  threatRadius: 8,
  /**
   * How much each personality shies away from relays nearer the enemy than
   * itself (0: goes anywhere, 1: home isles first).
   */
  caution: {
    balanced: 0.5,
    rush: 0.5,
    airswarm: 0.6,
    boom: 1,
    skyforce: 0.6,
    ironclad: 0.6,
  } as Record<StrategyName, number>,
  /**
   * Robot infantry share of the force a commander keeps on these maps at
   * least, on top of the squads the airlift is waiting for (which the
   * Assembly Bays make first): together about 40% of what it builds.
   */
  infantry: 0.3,
  /**
   * Fab Plants stop once ground vehicles are this share of the force: tanks
   * only reach the war over the islands by the bridges, at the enemy's base,
   * so the rest goes to squads, Condors and the air that holds the islands
   * (at 25-35% the air-only Skyforce won 80-100% of its games here).
   */
  vehicles: 0.15,
  /** Raptors a commander keeps against enemy air on these maps, at most (elsewhere 4; an air force 7). */
  raptors: 6,
  /** No personality goes all-in below this army value here (scrap; Rush and Ironclad otherwise go at 1400). */
  assaultFloor: 1700,
  /** Enemy Condors within this many tiles of our relays, base or Condors are intercepted… */
  interceptRadius: 12,
  /** …by at most this many units each; ground units only from this close (tiles). */
  interceptors: 2,
  interceptGround: 9,
  /**
   * Enemy Wasps and Hornets within this many tiles of a relay count against
   * a landing there, and over one our squads hold, our Raptors go after them
   * (the threat response only watches relays we own).
   */
  airGuard: 6,
  /**
   * Air strikes on enemy garrisons (the way to clear an island before a
   * lift): idle Wasps and Hornets worth this many times the garrison we know
   * of (seen, remembered, or guessed)…
   */
  strikeEdge: 1.8,
  /** …and at least this much scrap… */
  strikeMin: 380,
  /** …go no more often than this (s) at one relay. */
  strikeEvery: 20,
};
