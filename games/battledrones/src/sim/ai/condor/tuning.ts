/**
 * The commander's Condor drops (INFANTRY.md "AI"): Rush and Balanced keep one
 * dropship, load two infantry squads into it at home (whoever is free boards
 * at once, the next is called aboard as it comes free), fly it at the enemy's
 * harvester line on a route clear of the anti-air they can see or remember,
 * set the squads down a little short of the harvesters and let them fight.
 * With every harvester line covered, an assault under way gets the squads
 * flown up behind the wave instead (frontDrop).
 * The empty Condor flies home and goes again once two more squads are free;
 * a lost one is rebuilt (a few times a match). A drop that runs into guards,
 * anti-air or fire on the way in picks another way in or turns back, and
 * the next one steers clear of what it ran into. Ordinary board / unload /
 * move commands, same fog as everyone. Easy never drops.
 */

export const CONDOR_AI = {
  /** No drop boards before this (s): the opening settles first… */
  from: 150,
  /** …except under Airborne, whose Condor and squads wait at home from the start: the first drop may board this early (s). */
  airborneFrom: 60,
  /** Seconds from one drop landing (or being called off) to the next boarding. */
  every: 45,
  /**
   * Squads are called aboard as they come free (fresh from the Bay, back from
   * the field), a seat at a time: a boarding not full after this long (s)
   * goes with whoever is aboard, or is called off.
   */
  boardTimeout: 40,
  /** A loaded Condor that finds no clear route in this long (s) sets its squads down at home. */
  waitTimeout: 40,
  /** Seconds dropped squads raid on their own before they rejoin the army. */
  raid: 50,
  /** Condors built per match, at most (a lost one is rebuilt until then)… */
  maxBuilt: 3,
  /** …but no sooner than this (s) after the last one went down. */
  rebuild: 90,
  /** Drop this far (tiles) short of the harvesters, on the side facing home. */
  standoff: 2.5,
  /** Squads at least this healthy (share of max HP) are sent. */
  minHp: 0.7,
  /** Squads farther than this (tiles) from the Condor, or from home, aren't called to board. */
  reach: 16,
  /** A Condor that loses this share of its max HP on the way in turns back. */
  abortLoss: 0.3,
  /** Guards and anti-air a called-off drop ran into are remembered this long (s), where they were seen: the next drop steers clear. */
  recall: 90,
  /** …those within this many tiles of the Condor or its landing zone, when the drop is called off. */
  recallRadius: 8,
  /** Dropped squads go for a harvester (or Depot) they know of within this many tiles; else they hold the field. */
  chase: 8,
  /** Visible armed enemy ground value within this radius (tiles) of a drop point… */
  guardRadius: 6,
  /** …above this share of the squads' own value makes it a trap, not a raid. */
  guardShare: 0.8,
  /**
   * No way in to a harvester line, but an assault under way? Then the squads
   * are flown up behind the wave instead: the biggest group of ours pushing
   * out past this many tiles from home…
   */
  frontFrom: 18,
  /** …worth at least this much (scrap, within 5 tiles of its lead)… */
  frontValue: 500,
  /** …gets them set down this far (tiles) behind it, on the home side. */
  frontBack: 3,
};

/** Share of army value an Airborne commander keeps in squads at least (see flysGivenCondor). */
export const AIRBORNE_INFANTRY = 0.25;
