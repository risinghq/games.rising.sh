import { ECONOMY } from "./balance";
import { createFog } from "./fog";
import { createObjectiveState } from "./objectives";
import { createPowerState } from "./powers";
import { perSide } from "./sides";
import type { FactionState, World } from "./types";

const newFaction = (): FactionState => ({
  scrap: ECONOMY.startingScrap,
  pending: null,
  stats: {
    unitsBuilt: 0,
    unitsLost: 0,
    unitsKilled: 0,
    buildingsLost: 0,
    buildingsKilled: 0,
    scrapHarvested: 0,
    scrapSalvaged: 0,
  },
  incomeMult: 1,
});

export function createWorld(width: number, height: number): World {
  return {
    tick: 0,
    width,
    height,
    terrain: new Uint8Array(width * height),
    scrap: new Uint16Array(width * height),
    occupancy: new Int32Array(width * height),
    nextId: 1,
    units: new Map(),
    buildings: new Map(),
    projectiles: [],
    wrecks: [],
    powers: createPowerState(),
    objectives: createObjectiveState(),
    factions: perSide(newFaction),
    winner: null,
    fx: [],
    fog: createFog(width, height),
    mapId: "custom",
    biome: "temperate",
    seed: 1,
  };
}
