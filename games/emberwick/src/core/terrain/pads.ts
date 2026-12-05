// Pads level the ground under buildings; terrainHA is the full uncached height.
import type { CoreCircle } from "../shared.js";
import { lerp, sstep } from "../shared.js";
import { BEACONS, MOUTH, PADS, POND, REG } from "./layout.js";
import { natH, riverDist } from "./natural_height.js";

interface CorePadSpec {
  x: number;
  z: number;
  y: number;
  ry?: number;
  hx?: number;
  hz?: number;
  m?: number;
  f?: number;
}
export interface CorePad extends CorePadSpec {
  hx: number;
  hz: number;
  m: number;
  f: number;
  c: number;
  s: number;
  reach: number;
}
export function addPad(o: CorePadSpec): CorePad {
  // {x, z, ry (rad), hx, hz, m: flat margin, f: falloff, y}
  const d = { hx: 0, hz: 0, m: 1.5, f: 5, ...o };
  const p: CorePad = {
    ...d,
    c: Math.cos(o.ry || 0),
    s: Math.sin(o.ry || 0),
    reach: Math.hypot(d.hx, d.hz) + d.m + d.f,
  };
  PADS.push(p);
  return p;
}
function padDist(p: CorePad, x: number, z: number): number {
  const dx = x - p.x,
    dz = z - p.z;
  const lx = dx * p.c - dz * p.s,
    lz = dx * p.s + dz * p.c;
  return Math.hypot(
    Math.max(Math.abs(lx) - p.hx, 0),
    Math.max(Math.abs(lz) - p.hz, 0),
  );
}
export function padLevel(
  x: number,
  z: number,
  ry: number,
  hx: number,
  hz: number,
): number {
  // average natural height over a footprint
  const c = Math.cos(ry),
    s = Math.sin(ry);
  let sum = 0,
    n = 0;
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const lx = (i / 2) * hx,
        lz = (j / 2) * hz;
      sum += natH(x + lx * c + lz * s, z - lx * s + lz * c);
      n++;
    }
  return Math.round((sum / n) * 20) / 20;
}
// the square, the cave mouth (apron + a notch cut into the cliff) and the windmill knoll
addPad({ x: 0, z: 0, m: 10.5, f: 6, y: 0 });
addPad({
  x: MOUTH.x,
  z: MOUTH.z + 4.6,
  hx: 3.6,
  hz: 3.0,
  m: 1.0,
  f: 5,
  y: MOUTH.F,
});
addPad({
  x: MOUTH.x,
  z: MOUTH.z - 1.0,
  hx: 2.5,
  hz: 2.6,
  m: 0.1,
  f: 1.1,
  y: MOUTH.F - 0.05,
});
addPad({
  x: 68,
  z: 13.5,
  m: 3.4,
  f: 4,
  y: Math.round(natH(68, 13.5) * 20) / 20,
});
// meres in the fen: open water round Mother Hesk's island, Bartholomew's island and the cat's island
const MERES: (CoreCircle & { ir: number })[] = [
  { x: -118, z: 90, r: 11, ir: 3.6 },
  { x: -137, z: 64, r: 7.5, ir: 2.2 },
  { x: -92, z: 113, r: 6.5, ir: 1.9 },
];
for (const m of MERES) {
  addPad({ x: m.x, z: m.z, m: m.r, f: 4, y: -1.15 });
  addPad({ x: m.x, z: m.z, m: m.ir, f: 1.4, y: 0.32 });
}
// the stone circle's hilltop and the Hollow's floor
addPad({
  x: REG.circle.x,
  z: REG.circle.z,
  m: REG.circle.r + 1.5,
  f: 6,
  y: Math.round(natH(REG.circle.x, REG.circle.z) * 10) / 10,
});
addPad({
  x: REG.hollow.x,
  z: REG.hollow.z,
  m: 12.5,
  f: 6,
  y: Math.round(natH(REG.hollow.x, REG.hollow.z) * 10) / 10,
});
for (const [bx, bz] of BEACONS)
  addPad({ x: bx, z: bz, m: 3.2, f: 3, y: Math.round(natH(bx, bz) * 10) / 10 });

export function terrainHA(x: number, z: number): number {
  let h = natH(x, z);
  for (const p of PADS) {
    if (Math.abs(x - p.x) > p.reach || Math.abs(z - p.z) > p.reach) continue;
    const d = padDist(p, x, z);
    if (d < p.m + p.f) h = lerp(p.y, h, sstep(p.m, p.m + p.f, d));
  }
  const rd = riverDist(x, z);
  if (rd < 8.2) h = lerp(-1.75, h, sstep(3.4, 8.0, rd));
  const pdd = Math.hypot(x - POND.x, z - POND.z);
  if (pdd < POND.r + 3)
    h = lerp(-1.35, h, sstep(POND.r - 2.8, POND.r + 2.2, pdd));
  return h;
}
