import * as THREE from "three";
import { Terrain, type Biome } from "../../../sim/types";
import type { EdgeUniforms } from "./glsl";
import { terrainNoise } from "./tex";

/** Height of the water / lava surface. */
export const WATER_LEVEL = -0.12;
/** Lattice resolution: height samples per tile. */
export const RES = 3;
/** How far the skirt runs past the map's edge (tiles); it has faded out by there. */
export const SKIRT = 20;
/** Past this (tiles out) the skirt is open ground: no mirrored paint, relief or water. */
export const NEAR = 6;
/** The mirrored relief has eased flat this far out (tiles); mirrored water and lava stop here. */
export const FLAT = 4;
/** Near-skirt grid lines past the lattice-fine first tile: coarser as it flattens. */
export const NEAR_LINES = [1.5, 2, 2.5, 3, FLAT, 5, NEAR];
/**
 * Fog texel targets (see the fog shader in materials.ts). Unexplored is already a full shroud at a
 * tile's heart; Uncharted's 1 also pushes it right up to the explored edge, past the edge's mist bank.
 */
export const FOG_TARGET = {
  visible: 0,
  explored: 0.5,
  unexplored: 0.94,
  uncharted: 1,
};

export const TILE_H: Record<number, number> = {
  [Terrain.Ground]: 0,
  [Terrain.Road]: -0.02,
  [Terrain.Scrap]: 0.02,
  [Terrain.Crystal]: 0.02,
  [Terrain.Forest]: 0.03,
  [Terrain.Rough]: 0.05,
  [Terrain.Rock]: 0.95,
  [Terrain.Water]: -0.55,
  [Terrain.Bridge]: -0.55,
  [Terrain.Shallows]: -0.2,
  // the open sea falls away past the coastal shelf (the water shader darkens it with depth)
  [Terrain.Deep]: -1.3,
};
/** Extra noise relief by terrain (rock is craggy, rough ground lumpy). */
export const TILE_NOISE: Record<number, number> = {
  [Terrain.Rock]: 0.55,
  [Terrain.Rough]: 0.07,
  [Terrain.Forest]: 0.04,
  [Terrain.Ground]: 0.025,
  [Terrain.Water]: 0.08,
  [Terrain.Deep]: 0.12,
};

/** Flat colours per terrain, used only if the painted art is missing. */
export const FALLBACK: Record<number, number> = {
  [Terrain.Ground]: 0x5b6b3a,
  [Terrain.Rock]: 0x55565c,
  [Terrain.Scrap]: 0x4b4234,
  [Terrain.Water]: 0x1f4f6b,
  [Terrain.Road]: 0x6b6962,
  [Terrain.Rough]: 0x5a4a35,
  [Terrain.Forest]: 0x2f4a24,
  [Terrain.Crystal]: 0x3f5a44,
  [Terrain.Bridge]: 0x7a6a55,
  [Terrain.Shallows]: 0x3f7a8a,
  [Terrain.Deep]: 0x123a55,
};

export interface BiomeLook {
  shallow: number;
  deep: number;
  /** The open sea past the coastal shelf (Terrain.Deep); default: `deep` darkened. */
  abyss?: number;
  /** The world past the map's edge is open sea (the skirt eases into `abyss`), not the biome's ground. */
  farSea?: boolean;
  /** 0 water, 1 lava, 2 icy sea. */
  liquid: number;
  rock: number;
  bridge: number;
  /** Steel bridge decks (else timber). */
  steel: boolean;
  /** Ground grain contrast, the grain's north-west emboss, sharpening of the paint. */
  detail: [number, number, number];
  stone: StoneLook;
}

/** How the biome's rock material (art/textures.py) sits on the cliff walls and crags. */
export interface StoneLook {
  /** Tiles per repeat of the texture on the cliff walls and on the crags. */
  wall: number;
  crag: number;
  /** Detail contrast (1 = the texture's own). */
  contrast: number;
  /** The walls' colour against the painted rock around them, and how much darker their foot is. */
  lift: number;
  foot: number;
  /** The crags' roughness (obsidian glints). */
  rough: number;
}

/**
 * Mip bias of the rock material on the walls and on the crags: one isotropic level for the footprint's long
 * axis (no anisotropic filtering), so the walls, foreshortened up their height, go a little under it.
 */
export const ROCK_LOD_BIAS = { wall: -0.35, crag: 0 };
/** How far the walls' local colour keeps the painted rock's own brightness (else the map's average). */
export const ROCK_TINT_LUM = 0.5;

export const LOOK: Record<Biome, BiomeLook> = {
  temperate: {
    shallow: 0x4fa8b8,
    deep: 0x123f5c,
    liquid: 0,
    rock: 0x7c7b77,
    bridge: 0x8a7a64,
    steel: false,
    detail: [0.22, 2.6, 0.55],
    stone: {
      wall: 5,
      crag: 4,
      contrast: 1.5,
      lift: 1.15,
      foot: 0.35,
      rough: 0.75,
    },
  },
  desert: {
    shallow: 0x5fd8d0,
    deep: 0x147a8a,
    liquid: 0,
    rock: 0xa45a3a,
    bridge: 0x9a8058,
    steel: false,
    detail: [0.2, 3.4, 0.7],
    stone: {
      wall: 4.5,
      crag: 4,
      contrast: 2.0,
      lift: 1.15,
      foot: 0.35,
      rough: 0.75,
    },
  },
  arctic: {
    shallow: 0x9fd0ea,
    deep: 0x0f2a44,
    liquid: 2,
    rock: 0x8a929e,
    bridge: 0x7c8590,
    steel: false,
    detail: [0.08, 1.8, 0.45],
    stone: {
      wall: 5,
      crag: 4,
      contrast: 1.15,
      lift: 0.8,
      foot: 0.35,
      rough: 0.7,
    },
  },
  volcanic: {
    shallow: 0xffd060,
    deep: 0xff4a10,
    liquid: 1,
    rock: 0x2e2b2a,
    bridge: 0x6c6660,
    steel: true,
    detail: [0.22, 2.6, 0.55],
    stone: {
      wall: 5,
      crag: 4,
      contrast: 1.8,
      lift: 0.85,
      foot: 0.35,
      rough: 0.45,
    },
  },
  // turquoise lagoons over coral sand, falling away past the reef into sapphire open sea
  tropical: {
    shallow: 0x46e0d2,
    deep: 0x0b6f86,
    abyss: 0x062a48,
    farSea: true,
    liquid: 0,
    rock: 0xb4b0a2,
    bridge: 0x8a735a,
    steel: false,
    detail: [0.2, 2.8, 0.6],
    stone: {
      wall: 4.5,
      crag: 3.5,
      contrast: 1.4,
      lift: 1.2,
      foot: 0.5,
      rough: 0.85,
    },
  },
};

export interface TerrainArt {
  /** Painted chunks [row][col] (null = failed to load). */
  chunks: (THREE.Texture | null)[][];
  /** The biome's tileable rock material for the cliff walls and crags (null = failed: they go untextured). */
  rock: THREE.Texture | null;
  /** Painted px per tile and chunk size (px). */
  pxPerTile: number;
  chunk: number;
}

/** Uniforms shared by the ground and liquid shaders: noise, and the sky colour the skirt fades into. */
export function edgeUniforms(): EdgeUniforms {
  return {
    uTNoise: { value: terrainNoise() as THREE.Texture | null },
    uFarColor: { value: new THREE.Color(0x070a10) },
    uSkirt: { value: SKIRT },
    uNear: { value: NEAR },
  };
}
