import { Terrain, type Biome } from "../../sim/types";
import { Blend } from "./blend";
import { fields } from "./fields";
import { Lattice } from "./lattice";
import { sample } from "./noise";
import { shadeEdges, shadeTerrain } from "./shade";
import { Surface } from "./surface";

const BRIDGE = Terrain.Bridge;

/** Smallest blend weight worth shading. */
const MIN_WEIGHT = 0.002;

/**
 * Paint the w×h pixel rect at (x0, y0) of a map's ground at `px` pixels per
 * tile: RGBA, row-major. `grid` is the row-major size×size Terrain codes.
 */
export function paintTerrainPixels(
  grid: Uint8Array,
  size: number,
  biome: Biome,
  seed: number,
  px: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const f = fields(grid, size, seed >>> 0);
  const s = new Surface(grid, size, f, biome);
  const lattice = new Lattice(f.T, f.amp, size, s.palette, px, x0, y0, w, h);
  const blend = new Blend();
  const pixelSalt = Math.imul(seed | 0, 0x27d4eb2d) ^ px;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = x0 + x;
      const Y = y0 + y;
      s.u = (X + 0.5) / px;
      s.v = (Y + 0.5) / px;
      hashPixel(s, X, Y, pixelSalt);
      lattice.read(X, Y);
      s.warpedU = s.u + lattice.warpU;
      s.warpedV = s.v + lattice.warpV;
      const tile = blendTiles(s, blend);
      shadeBlend(s, blend, tile);
      writePixel(out, (y * w + x) * 4, s, lattice);
    }
  return out;
}

/** The grain and speckle hashes: per-pixel, from the global position, so chunks tile. */
function hashPixel(s: Surface, X: number, Y: number, salt: number): void {
  let hash = Math.imul(X ^ Math.imul(Y, 0x9e3779b1) ^ salt, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  s.grain = (hash >>> 0) / 4294967296;
  s.speckle = ((Math.imul(hash, 0x2545f491) >>> 8) & 0xffff) / 65536;
}

const clampTile = (t: number, size: number) =>
  Math.min(size - 1, Math.max(0, Math.floor(t)));

/**
 * Pick the terrains that colour this pixel into `blend`, and return the index
 * of the tile under the warped point. Straight decks and uniform patches skip
 * the spline.
 */
function blendTiles(s: Surface, blend: Blend): number {
  const { grid, size, fields: f, u, v, warpedU, warpedV } = s;
  const ci = clampTile(warpedU, size);
  const cj = clampTile(warpedV, size);
  const tile = cj * size + ci;
  const under = clampTile(v, size) * size + clampTile(u, size);
  const slant = f.deck[under]!;
  s.onDeck = false;
  if (slant >= 0) placeOnSlantedDeck(s, slant);
  if (s.onDeck || (slant < 0 && grid[under] === BRIDGE)) {
    // decks are crisp rectangles: no blending
    blend.only(BRIDGE);
  } else if (f.same[tile]) {
    blend.only(grid[tile]!);
  } else {
    const dx = Math.min(0.5, Math.max(-0.5, warpedU - ci - 0.5));
    const dy = Math.min(0.5, Math.max(-0.5, warpedV - cj - 0.5));
    blend.spline(grid, size, ci, cj, dx, dy);
  }
  return tile;
}

/** Where, in a slanted bridge's frame, the pixel lies (along, across from its centre), and whether it is on the deck. */
function placeOnSlantedDeck(s: Surface, run: number): void {
  const r = s.fields.runs[run]!;
  const ox = s.u - r.mx;
  const oy = s.v - r.mz;
  s.deckAlong = ox * r.ux + oy * r.uz - r.mid;
  s.deckAcross = oy * r.ux - ox * r.uz;
  s.onDeck = Math.abs(s.deckAlong) <= r.hl && Math.abs(s.deckAcross) <= r.hw;
  s.deckHalfWidth = r.hw;
}

/** Shade each blended terrain and sum the colours by weight into `s.blended`. */
function shadeBlend(s: Surface, blend: Blend, tile: number): void {
  const { fields: f, size } = s;
  const near = f.near[tile]!;
  s.shore = near & 1 ? sample(f.sd, size, s.warpedU, s.warpedV) : f.sd[tile]!;
  const nearRock = (near & 2) !== 0;
  s.blended[0] = s.blended[1] = s.blended[2] = 0;
  for (let q = 0; q < blend.count; q++) {
    const weight = blend.weight[q]!;
    if (weight < MIN_WEIGHT) continue;
    const t = blend.terrain[q]!;
    shadeTerrain(s, t, blend.membership[q]!);
    shadeEdges(s, t, nearRock);
    s.blended[0] = s.blended[0]! + s.color[0]! * weight;
    s.blended[1] = s.blended[1]! + s.color[1]! * weight;
    s.blended[2] = s.blended[2]! + s.color[2]! * weight;
  }
}

/** Low-frequency brightness and warm/cool drift, then grain. */
function writePixel(
  out: Uint8ClampedArray,
  o: number,
  s: Surface,
  lattice: Lattice,
): void {
  const { blended } = s;
  const grain = 1 + (s.grain + s.speckle - 1) * s.palette.grain;
  out[o] = (blended[0]! * lattice.brightness + lattice.warmth) * grain;
  out[o + 1] = blended[1]! * lattice.brightness * grain;
  out[o + 2] = (blended[2]! * lattice.brightness - lattice.warmth) * grain;
  out[o + 3] = 255;
}
