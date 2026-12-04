/**
 * What one side sees, as compact text with stable ids (AGENT-BATTLES.md
 * "What observe() shows"), in that side's own frame. Built only from:
 * the side's own units, buildings, queues, scrap and meter; enemy units it
 * can see now (seenEnemies: fog and Sniper concealment applied); enemy
 * buildings as last seen (knownBuildings); terrain it has explored; and
 * public information (Uplinks, supply crates, calldown telegraphs, the
 * clock). Never the enemy's scrap, queues or orders.
 *
 * `observeState` builds a structured observation (tests check it for fog
 * leaks); `renderObservation` turns it into the text an agent reads, and
 * nothing else goes into that text.
 */
export { briefing } from "./briefing";
export { TERRAIN_CHARS, TERRAIN_LEGEND, asciiMap } from "./ascii-map";
export { look } from "./look";
export { observeState } from "./state";
export { buildingTable, damageTable, unitTable } from "./tables";
export { renderObservation } from "./text";
export type * from "./types";
