import { Terrain, type Biome } from "../types";

/** How each biome dresses the same bones. */
export interface BiomeFlavour {
  /** River width range (tiles). */
  river: [number, number];
  /** What lines the banks (null: bare), and how much wider than the water. */
  bank: Terrain | null;
  bankW: number;
  /** A rim of Shallows straight off the water (ice shelves, reefs). */
  rim: number;
  fords: boolean;
  /** Woods, rough ground and rock outcrops, relative amounts. */
  forest: number;
  rough: number;
  rock: number;
  /** Words for the name and blurb. */
  names: string[];
  water: string;
  lake: string;
  bridge: string;
}

export const BIOME_FLAVOURS: Record<Biome, BiomeFlavour> = {
  temperate: {
    river: [3.6, 4.8],
    bank: Terrain.Rough,
    bankW: 2.6,
    rim: 0,
    fords: true,
    forest: 1,
    rough: 0.6,
    rock: 0.8,
    names: [
      "Willow",
      "Bracken",
      "Thornfield",
      "Greenwater",
      "Meadow",
      "Hawthorn",
      "Elder",
      "Foxglove",
    ],
    water: "river",
    lake: "lake",
    bridge: "stone",
  },
  desert: {
    river: [2.6, 3.4],
    bank: Terrain.Forest,
    bankW: 1.8,
    rim: 0,
    fords: true,
    forest: 0.25,
    rough: 1.3,
    rock: 1.5,
    names: [
      "Dune",
      "Sunscorch",
      "Mirage",
      "Sandstone",
      "Dustwind",
      "Saltpan",
      "Sirocco",
      "Amber",
    ],
    water: "wadi",
    lake: "oasis",
    bridge: "timber",
  },
  arctic: {
    river: [4, 5],
    bank: Terrain.Rough,
    bankW: 1.4,
    rim: 2.2,
    fords: true,
    forest: 0.85,
    rough: 0.6,
    rock: 0.8,
    names: [
      "Glacier",
      "Frost",
      "Rime",
      "Whiteout",
      "Icefang",
      "Snowdrift",
      "Hoarfrost",
      "Boreal",
    ],
    water: "icy river",
    lake: "frozen lake",
    bridge: "iron",
  },
  volcanic: {
    river: [3.4, 4.4],
    bank: Terrain.Rough,
    bankW: 3.2,
    rim: 0,
    fords: false,
    forest: 0.3,
    rough: 0.9,
    rock: 1.6,
    names: [
      "Cinder",
      "Ash",
      "Magma",
      "Obsidian",
      "Brimstone",
      "Scorch",
      "Ember",
      "Basalt",
    ],
    water: "lava river",
    lake: "lava lake",
    bridge: "steel",
  },
  tropical: {
    river: [4.6, 5.8],
    bank: Terrain.Forest,
    bankW: 2.4,
    rim: 1.3,
    fords: true,
    forest: 1.7,
    rough: 0.4,
    rock: 0.6,
    names: [
      "Mangrove",
      "Jade",
      "Monsoon",
      "Lagoon",
      "Coral",
      "Orchid",
      "Parrot",
      "Banyan",
    ],
    water: "jungle river",
    lake: "lagoon",
    bridge: "timber",
  },
};
