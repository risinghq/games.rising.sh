// ---- village leaders: quest stages they react to --------------------------------------------------
// Main-quest stages, by the index into MAIN_QUEST.stages.
export const MAIN_STAGE_HARVEST_EVE = 0,
  MAIN_STAGE_WARM_LANTERN = 1,
  MAIN_STAGE_FILL_LANTERN = 2,
  MAIN_STAGE_EMPTY_CRADLE = 3,
  MAIN_STAGE_WHAT_ORRIN_DID = 4,
  MAIN_STAGE_FORGE_FIRE = 5,
  MAIN_STAGE_WEST_ROAD = 6,
  MAIN_STAGE_KINDLING_STONES = 7,
  MAIN_STAGE_ELOWEN = 9,
  MAIN_STAGE_GLOAMWOOD = 12,
  MAIN_STAGE_LONG_FIELD = 15;

// A custom-flame side quest runs: not started (-1), asked, lit, rewarded with a spark.
export const SIDE_ASKED = 0,
  SIDE_LIT = 1,
  SIDE_REWARDED = 2;

// The north watch quest: not started (below 0), started, beacons being lit, all four lit, spark given.
export const WATCH_STARTED = 0,
  WATCH_LIGHTING_BEACONS = 2,
  WATCH_BEACONS_LIT = 3,
  WATCH_SPARK_GIVEN = 4;
