// The Goliath AI's tuning numbers.
import type { BuildingKind } from "../../types";
import type { Difficulty, StrategyName } from "../commander";

export const GOLIATH_AI = {
  /** Seconds into a match from which each personality considers a Gantry (Infinity: never). */
  gantryFrom: {
    balanced: 300,
    rush: 480,
    airswarm: 420,
    boom: 240,
    skyforce: 450,
    ironclad: 210,
  } as Record<StrategyName, number>,
  /** That hour, scaled by difficulty (Easy never builds one: a first-week player meets no Goliath). */
  gantryPace: { easy: Infinity, normal: 1, hard: 0.85 } as Record<
    Difficulty,
    number
  >,
  /** …and this much sooner (share of it) once an enemy Gantry is known. */
  answerGantry: 0.75,
  /** Income (scrap a minute, harvest + salvage + objectives) a side needs before it starts a Gantry… */
  gantryIncome: 900,
  /**
   * …or this much scrap floating in the bank. (At 900, sides on the
   * Archipelago's lean income put up Gantries 58 times in 30 round-robin
   * matches for 25 Goliaths: a Gantry with no Goliath to follow is 600 thrown away.)
   */
  gantryBank: 2000,
  /** No Gantry or Goliath while the army is worth less than this (scrap): the army comes first. */
  armyFloor: 900,
  /** A Gantry that found no room (or was lost) is not started again for this long (s)… */
  gantryRetry: 90,
  /** …and after this many are lost, not at all. */
  gantries: 2,
  /**
   * Field scrap (crystal at its worth) that must be left on our side of the map
   * for a Gantry: a mobile base pays only with fields to work. (The Proving
   * Grounds hold ~13k a side by 4:00 and run dry by 9:00: Goliaths there only
   * dragged short matches into 25-minute stalls; the bigger maps hold 25–70k.)
   */
  gantryFields: 15000,
  /** Goliaths alive or on the cradle, at most. */
  max: { easy: 1, normal: 2, hard: 2 } as Record<Difficulty, number>,
  /**
   * …and one on the island maps, where the war is squads, Condors and air over
   * the islands and a slow walk by the bridges (with two, the Archipelago's
   * lean economy stalled: island matches ran the full 25 minutes undecided).
   */
  islandMax: 1,
  /** Seconds between ordering one Goliath and the next. */
  again: 150,
  /** Share of income set aside for the next Goliath while one is wanted (the rest keeps the army coming). */
  save: {
    balanced: 0.45,
    rush: 0.35,
    airswarm: 0.35,
    boom: 0.5,
    skyforce: 0.35,
    ironclad: 0.55,
  } as Record<StrategyName, number>,

  /** A field within this many tiles of one of our drop-offs is served already. */
  siteServed: 8,
  /** Scrap a field must hold (crystal at its worth) to be worth a Goliath's walk. */
  siteMin: 2200,
  /** Fields this close to the enemy HQ are theirs. */
  enemyHome: 16,
  /** Known enemy buildings this close to a field make it theirs. */
  enemyNear: 7,
  /** A site within a known enemy defence's range plus this is under its guns. */
  defenceGap: 3,
  /** Pack up and move on once the field in reach holds less than this. */
  leaveBelow: 500,
  /** Tiles from the field a site may lie. */
  siteReach: 4.5,
  /** Island relays: a site this far from the relay at least (off its platform and its capture ring)… */
  relayMin: 3.5,
  /** …and at most. */
  relayMax: 5.5,
  /** Island relays are worth this many seconds of their pay. */
  relayWorth: 600,
  /** A forward post (no field worth it) is worth this much, this share of the way to the enemy HQ. */
  frontValue: 1500,
  frontShare: 0.4,
  /** Personalities that dig in at a forward post when no field pays (the rest guard home). */
  front: {
    balanced: true,
    rush: true,
    airswarm: false,
    boom: false,
    skyforce: false,
    ironclad: true,
  } as Record<StrategyName, boolean>,
  /** Personalities whose Goliaths walk with an assault. */
  siege: {
    balanced: false,
    rush: true,
    airswarm: false,
    boom: false,
    skyforce: false,
    ironclad: true,
  } as Record<StrategyName, boolean>,
  /** With no HQ, the base Goliath moves on once the field within this many tiles runs dry… */
  baseField: 9,
  /** …to a field no farther than this (tiles): it is the base, and it is slow. */
  baseMove: 36,
  /** Robot Love: our Goliaths keep this far (tiles) from the enemy's (GOLIATH.love.range is a draw)… */
  loveGap: 9,
  /** …unless what we field is under this share of what we see of theirs, the base in trouble: a draw beats a loss. */
  loveLosing: 0.5,
  /** Seconds between a held site's re-checks (is a better one worth the pack-up?). */
  recheck: 20,
  /** A better site must score this many times the current one to move. */
  better: 2,
  /** Sites given up on (no way there, no room, taken) are left alone this long (s). */
  avoid: 120,

  /** Harvesters sent to work an anchored Goliath's field (more are built for it). */
  harvesters: {
    balanced: 2,
    rush: 2,
    airswarm: 2,
    boom: 3,
    skyforce: 2,
    ironclad: 2,
  } as Record<StrategyName, number>,
  /** Outposts a Goliath puts up in its ring at a field, in order (Depot only for a rich field). */
  outposts: {
    balanced: ["depot", "turret", "sam-site"],
    rush: ["turret", "depot"],
    airswarm: ["depot", "sam-site"],
    boom: ["depot", "turret", "sam-site"],
    skyforce: ["sam-site", "depot"],
    ironclad: ["turret", "depot", "sam-site"],
  } as Record<StrategyName, BuildingKind[]>,
  /** A field must still hold this much for an outpost Depot (it serves the field after the Goliath moves on). */
  depotMin: 3000,
  /** A SAM site only once this much enemy air has been seen (Flak-weighted ai/commander seenAir). */
  samAir: 2,
  /** Seconds between outposts… */
  outpostEvery: 20,
  /** …and past the first at a site, only on this much income (scrap a minute): a dry economy builds an army first. */
  outpostIncome: 600,
  /** Sites keep this far (tiles) from an enemy Goliath (beyond its mortars' reach, 8). */
  goliathGap: 11,
  /** Squads an anchored Goliath trains to stand by it (more at an island relay, more still with no HQ). */
  garrison: 2,
  relayGarrison: 3,
  lastGarrison: 4,

  /** Menders the Airpads add for our Goliaths, at most (one with any; three for each hurt one). */
  menders: 4,
  /** Escort value (share of its list price) of idle army that walks with it… */
  escort: 0.35,
  /** …recruited from within this many tiles… */
  escortReach: 24,
  /** …standing this far from it (off its footprint and the harvesters' dock). */
  post: 3.2,
  /** Walking below this share of its HP (or with its arm cannons down): back to Menders and home… */
  retreatHp: 0.35,
  /** …until it is back up to this share. */
  resumeHp: 0.7,
  /** Walking with a wave it falls back below this share (its laser gone: the walk home is under fire). */
  siegeRetreat: 0.5,
  /** With a wave it keeps this many tiles behind the wave's lead… */
  behind: 3,
  /** …and falls in with one whose lead passes within this many tiles of it. */
  join: 16,
  /** From this many minutes in, a Goliath with nothing better to hold (a forward post) joins any assault. */
  lateSiege: 12,
  /** Visible enemy firepower within `danger` tiles over this many times what holds the site (and it hurt): pack up and go. */
  loseEdge: 1.5,
  danger: 9,
  /** Walking with a wave: own army worth this much within 8 tiles, or it holds back… */
  company: 450,
  /** …once within this many tiles of the enemy HQ. */
  deep: 18,

  /** A walk this many times the straight line (and `liftGain` tiles longer) is a lift if two Condors are free. */
  liftDetour: 1.8,
  liftGain: 20,
  /** Seconds a lift waits for its two Condors (or a clear sky) before the site is given up. */
  liftWait: 90,
  /** A Condor that loses this share of its HP on the way sets the Goliath down on the nearest land. */
  liftAbort: 0.25,
  /** Anti-air (Flak-weighted) on a lift's route above this calls it off: a downed Condor drops the Goliath. */
  liftAa: 0.2,
  /** A lift given up on isn't tried again for this long (s). */
  liftRetry: 150,
  /** Seconds the Condors have to hook on before the lift is called off. */
  liftHook: 30,

  /** An enemy Goliath counts as this many heavy units (Rocket Squads, Lancers, Hornets answer it). */
  heavyWeight: 3,
  /** A Goliath on an enemy Gantry pre-arms the counters as this many heavy units. */
  gantryWeight: 2,
  /** Strike an enemy Goliath with this many times what it can still do (its firepower and health, plus its escort)… */
  huntEdge: 1.3,
  /** …and at least this much… */
  huntMin: 700,
  /** …from units within this many tiles… */
  huntReach: 32,
  /** …this much less when a weapon of it is down (strike while it's weak)… */
  huntWeak: 0.8,
  /** …no more often than this (s) per Goliath; units that can hit them go for its Menders first, this many each. */
  huntEvery: 12,
  medicHunters: 2,
};
