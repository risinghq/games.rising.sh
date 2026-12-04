/**
 * Ground art for generated maps, painted at runtime: they have no pre-painted
 * chunks (art/terrain.py paints only the built-in maps offline), so this paints
 * an approximation of that look straight from the tile grid. Pure and
 * deterministic: a pixel's colour depends only on the grid, biome, seed, scale
 * and its own global position, so chunks of any size tile seamlessly.
 *
 * The look: per-biome palettes sampled from the built-in maps' art, tiles
 * blended into their neighbours with a narrow smooth kernel over
 * domain-warped coordinates (organic edges, no grid squares), distance
 * fields for water depth, banks and rock relief, then layered value noise
 * and per-pixel grain so it reads as painted rather than flat-filled.
 */
export { PAINT_CHUNK, PAINT_PX, paintMapPixels, paintTerrainArt } from "./art";
export { paintTerrainPixels } from "./paint";
