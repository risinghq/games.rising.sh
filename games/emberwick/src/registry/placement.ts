// Who lives where. Helpers that turn building-local positions into actor spawn fields.
import type { CoreVec2 } from "../core/shared.js";
import { DEG } from "../core/shared.js";
import type { Building } from "../core/geometry/building-state.js";
import type { ActorCircle, ActorInB } from "../chars/types.js";
import type { Character } from "../chars/character.js";

export const PARTY: Character[] = [];
export let player!: Character;

interface InBuildingSpot {
  floor: number;
  x: number;
  z: number;
  face?: number;
}

// Spawn fields for an actor standing on a building floor. `x` and `z` are in the building's
// frame, and the facing turns with the building.
export function placeInBuilding(
  building: Building,
  spot: InBuildingSpot,
): ActorInB {
  const { floor, x, z, face = 0 } = spot;
  const world = building.localY(x, building.levels[floor]!, z);
  return {
    x: world.x,
    y: world.y,
    z: world.z,
    face: face + (building.s.rot || 0) * DEG,
    b: building,
    f: floor,
  };
}

// World height of a point `rise` above a floor, for actors who sit or lie above it.
export function heightAboveFloor(
  building: Building,
  floor: number,
  rise: number,
): number {
  return building.localY(0, building.levels[floor]! + rise, 0).y;
}

// A seat on a circle round a table, turned to face the table's centre.
export function seatAroundTable(
  table: CoreVec2,
  radius: number,
  angle: number,
) {
  const [tableX, tableZ] = table;
  const x = tableX + radius * Math.cos(angle);
  const z = tableZ + radius * Math.sin(angle);
  return { x, z, face: Math.atan2(tableX - x, tableZ - z) };
}

// A point pushed `extra` further from the world origin along its own direction.
export function pushedOutward(point: CoreVec2, extra: number): CoreVec2 {
  const [x, z] = point;
  const distance = Math.hypot(x, z);
  return [
    (x * (distance + extra)) / distance,
    (z * (distance + extra)) / distance,
  ];
}

export function seated(sitHeight: number) {
  return { pose: "sit", sitY: sitHeight };
}

export function patrolling(route: CoreVec2[]) {
  return { mode: "patrol", wp: route };
}

// Two children running one circle around the same centre, `phase` radians apart.
export function playingTag(phase: number): ActorCircle {
  return { x: 0, z: 0, r: 4.1, sp: 2.9, a: phase };
}

export function setPlayer(value: typeof player): void {
  player = value;
}
