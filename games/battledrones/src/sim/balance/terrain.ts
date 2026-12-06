import { Terrain } from "../types";

export interface TerrainInfo {
  name: string;
  /** Tracked/wheeled units can enter. */
  ground: boolean;
  /** Hover units can enter. */
  hover: boolean;
  /** Speed multiplier for tracked/wheeled and hover units. */
  speed: number;
  hoverSpeed: number;
  /** Speed multiplier for robot infantry (0 = they can't enter: Water and Rock). */
  footSpeed: number;
  /** Buildings may be placed here. */
  buildable: boolean;
  /** Damage multiplier for ground units standing here (cover). */
  cover: number;
}

export const TERRAIN: Record<Terrain, TerrainInfo> = {
  [Terrain.Ground]: {
    name: "Ground",
    ground: true,
    hover: true,
    speed: 1,
    hoverSpeed: 1,
    footSpeed: 1,
    buildable: true,
    cover: 1,
  },
  [Terrain.Rock]: {
    name: "Rock",
    ground: false,
    hover: false,
    speed: 0,
    hoverSpeed: 0,
    footSpeed: 0,
    buildable: false,
    cover: 1,
  },
  [Terrain.Scrap]: {
    name: "Scrap field",
    ground: true,
    hover: true,
    speed: 0.85,
    hoverSpeed: 1,
    footSpeed: 0.85,
    buildable: false,
    cover: 1,
  },
  [Terrain.Water]: {
    name: "Water",
    ground: false,
    hover: true,
    speed: 0,
    hoverSpeed: 1,
    footSpeed: 0,
    buildable: false,
    cover: 1,
  },
  [Terrain.Road]: {
    name: "Road",
    ground: true,
    hover: true,
    speed: 1.35,
    hoverSpeed: 1.15,
    footSpeed: 1.35,
    buildable: true,
    cover: 1,
  },
  [Terrain.Rough]: {
    name: "Rough ground",
    ground: true,
    hover: true,
    speed: 0.6,
    hoverSpeed: 1,
    footSpeed: 1,
    buildable: false,
    cover: 1,
  },
  [Terrain.Forest]: {
    name: "Woods",
    ground: true,
    hover: true,
    speed: 0.55,
    hoverSpeed: 0.6,
    footSpeed: 1,
    buildable: false,
    cover: 0.7,
  },
  [Terrain.Crystal]: {
    name: "Crystal field",
    ground: true,
    hover: true,
    speed: 0.85,
    hoverSpeed: 1,
    footSpeed: 0.85,
    buildable: false,
    cover: 1,
  },
  [Terrain.Bridge]: {
    name: "Bridge",
    ground: true,
    hover: true,
    speed: 1.35,
    hoverSpeed: 1.15,
    footSpeed: 1.35,
    buildable: false,
    cover: 1,
  },
  [Terrain.Shallows]: {
    name: "Shallows",
    ground: true,
    hover: true,
    speed: 0.5,
    hoverSpeed: 1,
    footSpeed: 0.8,
    buildable: false,
    cover: 1,
  },
  [Terrain.Deep]: {
    name: "Open sea",
    ground: false,
    hover: false,
    speed: 0,
    hoverSpeed: 0,
    footSpeed: 0,
    buildable: false,
    cover: 1,
  },
};

export const FOG = {
  /** Visibility recompute cadence, in ticks (10Hz / 4 ≈ 2.5Hz–4Hz zone). */
  intervalTicks: 3,
};
