/**
 * The island map's free replacement Condor (lifeline.ts): a side with no
 * Condor (none flying, none being built) gets one `delay` s later, flown in
 * from the map edge nearest its HQ. It brings a free Trooper Squad only while
 * the side has fewer than `squadUnder` squads, so it rescues a side that has
 * lost its infantry and can't be farmed for troops.
 */
export const LIFELINE = {
  delay: 45,
  squadUnder: 2,
  /** How far inside the map edge it appears (tiles). */
  edgeInset: 1.5,
};

export const ECONOMY = {
  startingScrap: 600,
  /** Scrap a harvester can carry per trip. */
  harvesterCapacity: 100,
  /** Scrap mined per second while sitting on a field. */
  harvestRate: 21,
  /** Scrap transferred per second while unloading at a drop-off. */
  unloadRate: 140,
  /** Scrap in a fresh scrap-field tile. */
  scrapPerTile: 1500,
  /** Raw crystal in a fresh crystal tile… */
  crystalPerTile: 1200,
  /** …and each unit of it mined is worth this much scrap in the hold. */
  crystalValue: 1.6,
  /** New buildings must be placed within this range of a friendly building. */
  buildRadius: 6,
  /** Fraction of cost refunded when selling a building. */
  sellRefund: 0.5,
  /** Scrap per second every HQ salvages on its own (keeps broke sides alive). */
  hqTrickle: 2,
  /** Max units queued per production building. */
  maxQueue: 6,
};

/**
 * Battlefield salvage (salvage.ts): a destroyed combat unit leaves a
 * burning wreck worth a share of its cost, scooped up by the first ground
 * unit of either side to drive over it. Fights leave loot worth holding.
 */
export const SALVAGE = {
  /** Wreck value as a share of the dead unit's cost (harvesters leave none). */
  share: 0.3,
  /** Seconds a wreck lies on the field before it burns out. */
  ttl: 60,
  /** Seconds a fresh wreck burns before it can be salvaged (not mid-brawl). */
  hot: 2.5,
  /** A ground unit whose centre comes this close (tiles) collects the wreck. */
  pickupRadius: 0.9,
  /** A death spot no tank could reach (water, rock, a building) shifts to a passable tile this close, else no wreck. */
  shiftRadius: 2,
  /** Most wrecks on the field at once; past that the oldest burns out. */
  maxWrecks: 60,
};
