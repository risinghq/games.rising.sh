import type { CoreVec2 } from "../../core/shared.js";
import { R, TAU, rnd } from "../../core/shared.js";
import { POND } from "../../core/terrain/layout.js";
import type { Building } from "../../core/geometry/building-state.js";
import { V } from "../../village/state.js";
import { makeAnimal } from "../animals.js";

interface AnimalPen {
  // Where animals start, as [minX, maxX, minZ, maxZ].
  spawn: [number, number, number, number];
  // The rectangle they wander within, as [minX, minZ, maxX, maxZ].
  wander: [number, number, number, number];
}

const CHICKEN_YARD: AnimalPen = {
  spawn: [-13.8, -8.2, 25.2, 29.8],
  wander: [-14, 24.9, -8.0, 30.1],
};
const SHEEP_PASTURE: AnimalPen = {
  spawn: [72, 82, -4, 4],
  wander: [71, -5, 83, 5],
};
const CHICKEN_COUNT = 6;
const SHEEP_COUNT = 5;
const DUCK_COUNT = 4;
const MAX_IDLE_SECONDS = 5;

const DOG_START: CoreVec2 = [3, 3];
const DUCK_ORBIT_RADIUS: CoreVec2 = [2.0, 4.5];
const DUCK_ORBIT_SPEED: CoreVec2 = [0.25, 0.4];

// The random draws run in the order x, z, heading, idle time. Keep it: the seeded world
// depends on it.
function spawnGrazers(kind: string, count: number, pen: AnimalPen): void {
  const [minX, maxX, minZ, maxZ] = pen.spawn;
  for (let i = 0; i < count; i++) {
    const animal = makeAnimal(kind);
    animal.x = rnd(minX, maxX);
    animal.z = rnd(minZ, maxZ);
    animal.ry = rnd(0, TAU);
    animal.area = [...pen.wander];
    animal.t = rnd(0, MAX_IDLE_SECONDS);
  }
}

function spawnDucks(): void {
  for (let i = 0; i < DUCK_COUNT; i++) {
    const duck = makeAnimal("duck");
    duck.orbit = {
      x: POND.x,
      z: POND.z,
      r: rnd(...DUCK_ORBIT_RADIUS),
      sp: rnd(...DUCK_ORBIT_SPEED) * (R() < 0.5 ? 1 : -1),
      a: rnd(0, TAU),
    };
  }
}

// A cat asleep on a building floor, `rise` above it, curled at heading `yaw`.
function spawnSleepingCat(
  building: Building,
  floor: number,
  spot: { x: number; z: number; rise?: number },
  yaw: number,
): void {
  const cat = makeAnimal("cat");
  const world = building.localY(
    spot.x,
    building.levels[floor]! + (spot.rise ?? 0),
    spot.z,
  );
  cat.x = world.x;
  cat.z = world.z;
  cat.y = world.y;
  cat.ry = yaw;
  cat.b = building;
  cat.f = floor;
  cat.sleep = true;
}

export function spawnAnimals(): void {
  spawnGrazers("chicken", CHICKEN_COUNT, CHICKEN_YARD);
  spawnGrazers("sheep", SHEEP_COUNT, SHEEP_PASTURE);
  spawnDucks();

  const dog = makeAnimal("dog");
  dog.chase = true;
  [dog.x, dog.z] = DOG_START;

  spawnSleepingCat(V.inn, 0, { x: -5.5, z: -1.2 }, 1.2);
  spawnSleepingCat(V.store, 1, { x: -3.0, z: -3.3, rise: 0.62 }, 0.4);
  spawnSleepingCat(V.weaver, 0, { x: -2.3, z: -0.4 }, 2.2);
}
