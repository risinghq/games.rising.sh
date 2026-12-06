import type { BuildingKind } from "../types";
import type { ArmedStats } from "./armed";

interface BuildingStats extends ArmedStats {
  name: string;
  role: string;
  cost: number;
  hp: number;
  sight: number;
  /** Square footprint edge, in tiles. */
  size: number;
  buildTime: number;
  /** Any one of these must already stand before construction can start. */
  requires?: BuildingKind[];
  /** Every one of these must already stand before construction can start (the Gantry). */
  requiresAll?: BuildingKind[];
  /** One per side: it can't be started while the side has one (standing). */
  unique?: boolean;
  /** Always visible to the enemy, through fog and on the minimap, with what it is building. */
  alwaysVisible?: boolean;
  /** Harvesters may unload scrap here. */
  dropOff?: boolean;
}

export const BUILDINGS: Record<BuildingKind, BuildingStats> = {
  hq: {
    name: "HQ",
    role: "Command centre. Builds Harvesters, takes scrap. Lose it and every Goliath, lose the game.",
    cost: 0,
    hp: 3200,
    sight: 7,
    size: 3,
    buildTime: 0,
    dropOff: true,
    // point defence: swats early drone raids, leaves ground assaults to real defences
    targets: "air",
    dps: 9,
    range: 4.5,
    shotInterval: 0.5,
    dmgType: "kinetic",
    fx: "mg",
  },
  "fab-plant": {
    name: "Fab Plant",
    role: "Builds ground vehicles.",
    cost: 300,
    hp: 1000,
    sight: 4,
    size: 2,
    buildTime: 10,
    targets: "none",
    dps: 0,
    range: 0,
  },
  airpad: {
    name: "Airpad",
    role: "Builds flying drones.",
    cost: 350,
    hp: 850,
    sight: 4,
    size: 2,
    buildTime: 12,
    targets: "none",
    dps: 0,
    range: 0,
  },
  "tech-lab": {
    name: "Tech Lab",
    role: "Unlocks Mortar, Mastodon, Lancer, Hornet and Sniper.",
    cost: 450,
    hp: 800,
    sight: 4,
    size: 2,
    buildTime: 20,
    requires: ["fab-plant", "airpad", "assembly-bay"],
    targets: "none",
    dps: 0,
    range: 0,
  },
  depot: {
    name: "Depot",
    role: "Forward scrap drop-off. Build it near distant fields.",
    cost: 250,
    hp: 800,
    sight: 4,
    size: 2,
    buildTime: 10,
    dropOff: true,
    targets: "none",
    dps: 0,
    range: 0,
  },
  turret: {
    name: "Turret",
    role: "Autocannon defence. Hits ground and air.",
    cost: 225,
    hp: 650,
    sight: 6,
    size: 1,
    buildTime: 8,
    targets: "both",
    dps: 26,
    range: 4.5,
    shotInterval: 0.5,
    dmgType: "kinetic",
    fx: "cannon",
  },
  "sam-site": {
    name: "SAM Site",
    role: "Long-range anti-air missiles.",
    cost: 275,
    hp: 560,
    sight: 7,
    size: 1,
    buildTime: 9,
    targets: "air",
    dps: 32,
    range: 6.5,
    shotInterval: 1.2,
    dmgType: "missile",
    fx: "missile",
  },
  radar: {
    name: "Radar",
    role: "Reveals a wide area through the fog.",
    cost: 200,
    hp: 450,
    sight: 13,
    size: 1,
    buildTime: 8,
    targets: "none",
    dps: 0,
    range: 0,
  },
  "assembly-bay": {
    name: "Assembly Bay",
    role: "Builds robot infantry.",
    cost: 250,
    hp: 700,
    sight: 4,
    size: 2,
    buildTime: 15,
    targets: "none",
    dps: 0,
    range: 0,
  },
  gantry: {
    name: "Gantry",
    role: "Builds the Goliath. One per side, and the enemy can always see it.",
    cost: 600,
    hp: 1200,
    sight: 5,
    size: 3,
    buildTime: 25,
    requiresAll: ["fab-plant", "airpad", "tech-lab", "assembly-bay"],
    unique: true,
    alwaysVisible: true,
    targets: "none",
    dps: 0,
    range: 0,
  },
};
