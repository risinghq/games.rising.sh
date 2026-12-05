import * as THREE from "three";
import type { MapDef } from "../../sim/maps";
import type { TerrainArt } from "../three/terrain";
import { paintTerrainPixels } from "./paint";

/** Painted px per tile and chunk size for generated maps (half the built-ins' 48 px: painted on the player's CPU). */
export const PAINT_PX = 24;
export const PAINT_CHUNK = 1024;

/** A generated map's grid, as the painter wants it. */
const gridOf = (def: MapDef): Uint8Array | null => def.random?.terrain ?? null;

/** Paint a whole generated map at `px` per tile into one RGBA buffer (thumbnails, previews). */
export function paintMapPixels(
  def: MapDef,
  px: number,
): Uint8ClampedArray | null {
  const grid = gridOf(def);
  if (!grid) return null;
  const n = def.size * px;
  return paintTerrainPixels(
    grid,
    def.size,
    def.biome,
    def.random!.seed,
    px,
    0,
    0,
    n,
    n,
  );
}

/**
 * Paint a generated map's ground art as chunked canvas textures (the shape
 * loadTerrainArt hands the 3D terrain), a chunk at a time with a yield in
 * between so the loading screen keeps drawing. The edge chunks are narrower
 * (a 108-tile map at 24 px is 2592 px: 1024 + 1024 + 544). `rock` is left
 * null: the caller loads the biome's rock material.
 */
export async function paintTerrainArt(
  def: MapDef,
  progress?: (k: number) => void,
): Promise<TerrainArt> {
  const grid = gridOf(def);
  const full = def.size * PAINT_PX;
  const n = Math.ceil(full / PAINT_CHUNK);
  const chunks: (THREE.Texture | null)[][] = [];
  for (let r = 0; r < n; r++) {
    const row: (THREE.Texture | null)[] = [];
    chunks.push(row);
    for (let c = 0; c < n; c++) {
      await new Promise((res) => setTimeout(res, 0));
      const x0 = c * PAINT_CHUNK;
      const y0 = r * PAINT_CHUNK;
      const w = Math.min(PAINT_CHUNK, full - x0);
      const h = Math.min(PAINT_CHUNK, full - y0);
      row.push(grid ? paintChunk(def, grid, x0, y0, w, h, c, r) : null);
      progress?.((r * n + c + 1) / (n * n));
    }
  }
  return { chunks, rock: null, pxPerTile: PAINT_PX, chunk: PAINT_CHUNK };
}

function paintChunk(
  def: MapDef,
  grid: Uint8Array,
  x0: number,
  y0: number,
  w: number,
  h: number,
  col: number,
  row: number,
): THREE.Texture | null {
  try {
    const data = paintTerrainPixels(
      grid,
      def.size,
      def.biome,
      def.random!.seed,
      PAINT_PX,
      x0,
      y0,
      w,
      h,
    );
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.putImageData(
      new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h),
      0,
      0,
    );
    return new THREE.CanvasTexture(canvas);
  } catch (e) {
    console.warn("terrain paint failed:", def.id, col, row, e);
    return null;
  }
}
