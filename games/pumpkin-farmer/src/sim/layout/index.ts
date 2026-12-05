// Shared world layout for the Foggy Diorama tile (aesthetics/prototype-1.html).
// The sim uses it for walking distances and family/farmer routes; the renderer uses it to place things
// and to register tap hitboxes. World units: the tile spans x, z in [-20, 20]; y is up; land ends at
// x = 8.5, then beach to x = 11.5, then sea. Pure data plus a few pure helpers.
export {
  TILE,
  ROWS,
  rowZ,
  aisleZ,
  PICK_X,
  pickSpot,
  rowAt,
} from "./geometry.js";
export type { Pt, PathNode } from "./geometry.js";
export { PLACES, HIDEOUTS, SWARM_SPOTS, VINE_SPOTS } from "./places.js";
export { POKE_ZONES, MISCHIEF_ENTRY, ZONES } from "./zones.js";
export type { Zone } from "./zones.js";
export { ROAD } from "./road.js";
export {
  NODES,
  EDGES,
  nodeAt,
  route,
  routeLength,
  nearestNode,
  QUEUE,
} from "./graph.js";
