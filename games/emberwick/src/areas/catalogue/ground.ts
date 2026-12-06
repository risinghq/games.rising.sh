// ---- small helpers the builders share: hashing, naming, standing on the ground -------------------
import { B } from "../../core/geometry/builder.js";
import { terrainHA } from "../../core/terrain/pads.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { groundAt } from "../../core/terrain/ground.js";
import { BASEVEG, vegShow } from "../../world/vegetation-state.js";
import type { EditorHandle, EditorPoint, EditorResolved } from "../types.js";

const FNV_OFFSET_BASIS = 2166136261;
const FNV_PRIME = 16777619;
const SLUG_MAX_LENGTH = 32;
// Random sizes snap to a grid of 1/50 so the shape cache stays small.
const SIZE_GRID_PER_UNIT = 50;
// Ground is sampled on a 5 x 5 grid over the footprint, from -half to +half in each direction.
const FOOTPRINT_SAMPLE_STEPS = 2;
const LEVEL_ROUNDING_PER_UNIT = 20;
// How far above the terrain a floor may sit and still count as under a thing.
const FLOOR_SEARCH_HEIGHT = 0.6;
const VEG_CLEAR_RADIUS_FACTOR = 0.6;
export const FAR_AWAY = 1e9;

export function hashStr(s: string): number {
  let h = FNV_OFFSET_BASIS;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME);
  }
  return h >>> 0;
}

export const slug = (s: string): string =>
  String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SLUG_MAX_LENGTH);

export const q2 = (v: number): number =>
  Math.round(v * SIZE_GRID_PER_UNIT) / SIZE_GRID_PER_UNIT;

// Runs `fn` with the builder placed at the object's spot.
export function inF(o: EditorResolved, fn: () => void, dy = 0): void {
  B.push(o.x, o.y + dy, o.z, o.ry);
  try {
    fn();
  } finally {
    B.pop();
  }
}

// Calls `visit` with the world x and z of every sample point over a rotated footprint.
function forEachFootprintSample(
  x: number,
  z: number,
  ry: number,
  hx: number,
  hz: number,
  visit: (worldX: number, worldZ: number) => void,
): void {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  for (let i = -FOOTPRINT_SAMPLE_STEPS; i <= FOOTPRINT_SAMPLE_STEPS; i++) {
    for (let j = -FOOTPRINT_SAMPLE_STEPS; j <= FOOTPRINT_SAMPLE_STEPS; j++) {
      const lx = (i / FOOTPRINT_SAMPLE_STEPS) * hx;
      const lz = (j / FOOTPRINT_SAMPLE_STEPS) * hz;
      visit(x + lx * c + lz * s, z - lx * s + lz * c);
    }
  }
}

// The ground as it is right now, without whatever pad this object is about to add.
export function levelAt(
  x: number,
  z: number,
  ry: number,
  hx: number,
  hz: number,
): number {
  let sum = 0;
  let count = 0;
  forEachFootprintSample(x, z, ry, hx, hz, (wx, wz) => {
    sum += terrainHA(wx, wz);
    count++;
  });
  return (
    Math.round((sum / count) * LEVEL_ROUNDING_PER_UNIT) /
    LEVEL_ROUNDING_PER_UNIT
  );
}

export function rangeAt(
  x: number,
  z: number,
  ry: number,
  hx: number,
  hz: number,
): EditorPoint {
  let lo = FAR_AWAY;
  let hi = -FAR_AWAY;
  forEachFootprintSample(x, z, ry, hx, hz, (wx, wz) => {
    const h = terrainH(wx, wz);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  });
  return [lo, hi];
}

// Where a thing stands: on the ground, or on a floor if there's one under it.
export function ystand(x: number, z: number, lift = 0): number {
  const terrain = terrainH(x, z);
  const floor = groundAt(x, z, terrain + lift + FLOOR_SEARCH_HEIGHT).h;
  return Math.max(floor, terrain + lift);
}

// A test for "is this point inside the rotated box", with an optional margin.
export function obbTest(
  x: number,
  z: number,
  ry: number,
  hx: number,
  hz: number,
): (px: number, pz: number, r?: number) => boolean {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return (px, pz, r = 0) => {
    const dx = px - x;
    const dz = pz - z;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < hx + r && Math.abs(lz) < hz + r;
  };
}

export function clearVeg(
  h: EditorHandle,
  test: (x: number, z: number, r: number) => boolean,
): void {
  for (const v of BASEVEG) {
    if (!test(v.x, v.z, v.r * VEG_CLEAR_RADIUS_FACTOR)) continue;
    vegShow(v, false);
    h.veg.push(v);
  }
}
