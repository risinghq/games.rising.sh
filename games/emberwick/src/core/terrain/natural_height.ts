// Natural ground height: river, mountain, near countryside and far regions, before any pad is levelled.
import { CoreEllipse, clamp, fbm2, lerp, sstep } from "../shared.js";
import {
  BEACONS,
  CoreBarrow,
  MOUTH,
  POND,
  REG,
  RIVER,
  WORLD,
} from "./layout.js";

export function segDist(
  px: number,
  pz: number,
  a: readonly number[],
  b: readonly number[],
): number {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = clamp(
    ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz),
    0,
    1,
  );
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
export function riverDist(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++)
    best = Math.min(best, segDist(x, z, RIVER[i], RIVER[i + 1]));
  return best;
}
// the mountain's foot line wanders in spurs and bays
export function footZ(x: number): number {
  return (
    -51 +
    3.6 * Math.sin(x * 0.07 + 0.9) +
    2.0 * Math.sin(x * 0.17 + 2.6) +
    0.9 * Math.sin(x * 0.41) -
    18 * sstep(2, 44, x) -
    5 * sstep(-58, -95, x) -
    26 * sstep(60, 110, x) -
    36 * sstep(-80, -130, x) +
    1.2 * Math.exp(-(((x - MOUTH.x) / 6) ** 2))
  );
}
function terrace(h: number, step: number, a: number): number {
  const q = h / step,
    i = Math.floor(q),
    f = q - i;
  return lerp(h, (i + sstep(0.5, 0.93, f)) * step, a);
}
export function mountainHA(x: number, z: number): number {
  const u = footZ(x) - z; // metres north of the foot
  if (u < -4) return 0;
  const env = 1 - 0.55 * sstep(-6, 42, x) + 0.4 * sstep(90, 140, x); // lower toward the east, rising again past the Gloamwood
  const cb =
    2.2 +
    5.5 * fbm2(x * 0.06 + 5, 3.3, 3) +
    6 * Math.exp(-(((x - MOUTH.x) / 8) ** 2)); // lowest cliff band
  const cw = 1.4 + 3.5 * fbm2(x * 0.09 - 2, 7.1, 2);
  let p =
    cb * sstep(-1.2, cw, u) +
    11 * sstep(cw, 22, u) +
    12 * sstep(14, 46, u) +
    14 * sstep(40, 90, u);
  const rn = 1 - Math.abs(fbm2(x * 0.045 + 11, z * 0.045 - 3, 4) * 2 - 1);
  const rn2 = 1 - Math.abs(fbm2(x * 0.12 - 4, z * 0.12 + 9, 3) * 2 - 1);
  p += (rn * 10 + rn2 * 2.2) * sstep(2, 30, u);
  p += 11 * Math.exp(-(((x + 38) / 16) ** 2 + ((z + 104) / 12) ** 2));
  p += 9 * Math.exp(-(((x - 6) / 13) ** 2 + ((z + 104) / 10) ** 2));
  p += 7 * Math.exp(-(((x + 72) / 12) ** 2 + ((z + 96) / 12) ** 2));
  p += 16 * Math.exp(-(((x - 20) / 30) ** 2 + ((z + 150) / 18) ** 2));
  p *= env;
  const stp = 2.6 + 1.8 * fbm2(x * 0.03 + 1, z * 0.03 + 4, 2);
  return terrace(p, stp, 0.42 * sstep(3, 10, p));
}
let NAT0 = 0;
// the countryside close to the village (unchanged from the first build)
function natNearRaw(x: number, z: number): number {
  const n1 = fbm2(x * 0.024 + 3.1, z * 0.024 - 7.4, 3);
  const n2 = fbm2(x * 0.075 - 1.7, z * 0.075 + 2.3, 3);
  let h = (n1 - 0.5) * 8.5 + (n2 - 0.5) * 1.8;
  h += 0.06 * clamp(-z - 2, 0, 60); // climbs toward the mountain
  h += 0.03 * clamp(-x - 14, 0, 60); // and the western hills
  h += 0.055 * clamp(z - 4, 0, 50) * (1 - sstep(10, 40, x)); // and the southern woods
  const r = Math.hypot(x * 0.92, z);
  h +=
    sstep(52, 90, r) *
    (1.0 + fbm2(x * 0.035 + 3, z * 0.035 - 2) * 8.5) *
    sstep(-30, -5, z);
  h += 2.8 * Math.exp(-((x - 68) ** 2 + (z - 14) ** 2) / 200); // windmill hill
  return h;
}
// soft 0..1 mask for an ellipse with a wobbly edge
function regionW(
  R: CoreEllipse,
  x: number,
  z: number,
  edge = 0.3,
  wob = 0.18,
): number {
  const d =
    Math.hypot((x - R.x) / R.rx, (z - R.z) / R.rz) +
    (fbm2(x * 0.05 + R.x, z * 0.05 - R.z, 2) - 0.5) * wob * 2;
  return 1 - sstep(1 - edge, 1, d);
}
export function wFen(x: number, z: number): number {
  return regionW(REG.fen, x, z, 0.35, 0.22);
}
export function wDowns(x: number, z: number): number {
  return regionW(REG.downs, x, z, 0.4, 0.2);
}
export function wGloam(x: number, z: number): number {
  return regionW(REG.gloam, x, z, 0.4, 0.2);
}
function gauss(
  x: number,
  z: number,
  cx: number,
  cz: number,
  r: number,
): number {
  return Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
}
export const BARROWS: CoreBarrow[] = [
  [-140, -38, 9.5, 4.2],
  [-126, -24, 5, 2.2],
  [-150, -58, 6, 2.6],
  [-131, -56, 4.5, 1.9],
  [-152, -22, 5.5, 2.4],
  [-100, -30, 4, 1.6],
];
// the far country: absolute heights, before the river, pond and mountain are applied
function farH(x: number, z: number): number {
  const n1 = fbm2(x * 0.024 + 3.1, z * 0.024 - 7.4, 3),
    n2 = fbm2(x * 0.075 - 1.7, z * 0.075 + 2.3, 3);
  let base = 1.6 + (n1 - 0.5) * 6.5 + (n2 - 0.5) * 1.6;
  let wsum = 1,
    hsum = base;
  // southern farmland: broad and gentle
  const wf = sstep(48, 75, z) * (1 - sstep(-75, -95, x));
  if (wf > 0) {
    let h = 1.3 + (n1 - 0.5) * 2.6 + (n2 - 0.5) * 0.5 + 0.01 * (z - 60);
    h = lerp(
      h,
      1.25,
      (1 -
        sstep(16, 26, Math.hypot((x - REG.field.x) / 1.4, z - REG.field.z))) *
        0.85,
    ); // the Long Field lies flat
    hsum += h * wf * 3;
    wsum += wf * 3;
  }
  // the Wisp Fen: a drowned basin of pools and hummocks
  const wfen = wFen(x, z);
  if (wfen > 0) {
    const isl = fbm2(x * 0.11 + 31, z * 0.11 - 17, 3),
      isl2 = fbm2(x * 0.24 + 3, z * 0.24 + 8, 2),
      big = fbm2(x * 0.03 - 5, z * 0.03 + 9, 2);
    let h =
      -1.3 +
      1.9 * sstep(0.42, 0.58, isl * 0.62 + isl2 * 0.18 + big * 0.2 + 0.02) +
      0.25 * (isl2 - 0.5);
    hsum += h * wfen * 10;
    wsum += wfen * 10;
  }
  // the Barrow Downs: long smooth chalk swells, barrows, the circle on its hill
  const wd = wDowns(x, z);
  if (wd > 0) {
    const s = fbm2(x * 0.016 + 7, z * 0.016 + 2, 3);
    let h = 2.0 + 9.0 * sstep(0.3, 0.75, s) + (n2 - 0.5) * 0.8;
    const cd = Math.hypot(x - REG.circle.x, z - REG.circle.z);
    h = lerp(h, 8.5, 1 - sstep(REG.circle.r + 2, REG.circle.r + 18, cd)); // the circle's hill, flat-topped
    hsum += h * wd * 4;
    wsum += wd * 4;
  }
  // the Gloamwood: knotted forest hills under the mountain
  const wg = wGloam(x, z);
  if (wg > 0) {
    const s = fbm2(x * 0.035 - 13, z * 0.035 + 5, 3);
    let h = 2.2 + 6.0 * s + 2.2 * sstep(-30, -100, z);
    h = lerp(
      h,
      3.0,
      1 - sstep(14, 26, Math.hypot(x - REG.hollow.x, z - REG.hollow.z)),
    ); // the Hollow: a bowl in the trees
    hsum += h * wg * 4;
    wsum += wg * 4;
  }
  let h = hsum / wsum;
  // barrow mounds sit on whatever the downs are doing
  for (const [bx, bz, br, bh] of BARROWS) {
    const d = Math.hypot(x - bx, z - bz);
    if (d < br * 1.6) h += bh * (1 - sstep(br * 0.25, br * 1.15, d)) ** 1.2;
  }
  for (const [bx, bz] of BEACONS) {
    // each beacon crowns a little hill
    const d = Math.hypot(x - bx, z - bz);
    if (d < 30)
      h =
        lerp(h, Math.max(h, 7.5), (1 - sstep(4, 26, d)) * 0.9) +
        2.5 * (1 - sstep(0, 24, d));
  }
  // the world's rim: hills and cliffs closing the valley in
  const rw = Math.hypot((x - WORLD.cx) * 0.97, z - WORLD.cz);
  const pass = 1 - sstep(8, 22, Math.abs(x - 7 - (z - 140) * 0.05)) * 1; // the south road's way in through the hills
  h +=
    sstep(146, 176, rw) *
    (9 + 14 * fbm2(x * 0.04 + 9, z * 0.04 - 6, 3)) *
    (1 - pass * sstep(120, 140, z) * 0.85);
  return h;
}
export function natH(x: number, z: number): number {
  let near = natNearRaw(x, z) - NAT0;
  near = (near - 0.05 + Math.sqrt((near + 0.05) ** 2 + 0.02)) / 2; // stay above the water table
  const r = Math.hypot(x * 0.92, z);
  const w = sstep(56, 92, r);
  let h = w > 0 ? lerp(near, farH(x, z), w) : near;
  h = lerp(
    0.3,
    h,
    sstep(POND.r + 1, POND.r + 14, Math.hypot(x - POND.x, z - POND.z)),
  );
  h = lerp(0.35, h, sstep(7, 22, riverDist(x, z))); // river floodplain
  return h + mountainHA(x, z);
}
{
  let s = 0,
    n = 0;
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++)
      if (i * i + j * j <= 16) {
        s += natNearRaw(i * 2.5, j * 2.5);
        n++;
      }
  NAT0 = s / n;
}
MOUTH.z = Math.round((footZ(MOUTH.x) - 0.3) * 10) / 10;
MOUTH.F = Math.round(natH(MOUTH.x, MOUTH.z + 5) * 10) / 10;
