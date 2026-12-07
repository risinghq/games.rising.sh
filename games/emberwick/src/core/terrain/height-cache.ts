// Height cache: once every building has claimed its level ground the whole terrain is baked
// into a 1 m grid. The ground mesh is built from exactly these samples and terrainH
// interpolates them along the same triangles, so feet, props and physics sit on the visible
// surface, and the per-frame cost is a couple of array reads.
import { WORLD } from "./layout.js";
import { mountainHA } from "./natural-height.js";
import { terrainHA } from "./pads.js";

interface CoreHeightCache {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  st: number;
  nx: number;
  nz: number;
  h: Float32Array | null;
  m: Float32Array | null;
}
export const HC: CoreHeightCache = {
  x0: -192,
  z0: -182,
  x1: 192,
  z1: 200,
  st: 1,
  nx: 0,
  nz: 0,
  h: null,
  m: null,
};
export function bakeTerrain(): void {
  HC.nx = Math.round((HC.x1 - HC.x0) / HC.st) + 1;
  HC.nz = Math.round((HC.z1 - HC.z0) / HC.st) + 1;
  const h = new Float32Array(HC.nx * HC.nz),
    m = new Float32Array(HC.nx * HC.nz);
  for (let j = 0; j < HC.nz; j++)
    for (let i = 0; i < HC.nx; i++) {
      const x = HC.x0 + i * HC.st,
        z = HC.z0 + j * HC.st,
        k = j * HC.nx + i;
      h[k] = terrainHA(x, z);
      m[k] = mountainHA(x, z);
    }
  HC.h = h;
  HC.m = m;
}
function hcSample(arr: Float32Array, x: number, z: number): number | null {
  const fx = (x - HC.x0) / HC.st,
    fz = (z - HC.z0) / HC.st;
  const i = Math.floor(fx),
    j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= HC.nx - 1 || j >= HC.nz - 1) return null;
  const u = fx - i,
    v = fz - j,
    k = j * HC.nx + i;
  const a = arr[k]!,
    b = arr[k + 1]!,
    c = arr[k + HC.nx]!,
    d = arr[k + HC.nx + 1]!;
  return u + v <= 1
    ? a + (b - a) * u + (c - a) * v
    : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function terrainH(x: number, z: number): number {
  if (HC.h) {
    const v = hcSample(HC.h, x, z);
    if (v !== null) return v;
  }
  return terrainHA(x, z);
}
export function mountainH(x: number, z: number): number {
  if (HC.m) {
    const v = hcSample(HC.m, x, z);
    if (v !== null) return v;
  }
  return mountainHA(x, z);
}
export function inWorld(x: number, z: number): boolean {
  return Math.hypot(x - WORLD.cx, z - WORLD.cz) < WORLD.r;
}
