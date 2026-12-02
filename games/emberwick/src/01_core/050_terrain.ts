// ---- terrain -------------------------------------------------------------------
// The village sits in a bowl of rolling country. Beyond it the land becomes a set of
// regions: farmland to the south, the Wisp Fen to the south-west, the Barrow Downs to the
// west, the Gloamwood under the mountain to the north-east, and the mountain across the north.
interface CorePadSpec { x: number; z: number; y: number; ry?: number; hx?: number; hz?: number; m?: number; f?: number }
interface CorePad extends CorePadSpec { hx: number; hz: number; m: number; f: number; c: number; s: number; reach: number }
interface CoreCarve extends CoreBounds { pts: CoreVec2[]; maxY?: number; when?: () => boolean }
type CoreBeacon = [x: number, z: number, id: string];
type CoreBarrow = [x: number, z: number, r: number, h: number];

const RIVER: CoreVec2[] = [[57, -100], [52, -62], [47.5, -32], [45, -8], [44.8, 12], [48, 36], [54, 62], [60, 100], [66, 138], [72, 185]];
const POND: CoreCircle = { x: -41, z: 35, r: 7.5 };
const PADS: CorePad[] = [];     // flattened ground: oriented rects with a flat margin and a blend falloff
const CARVES: CoreCarve[] = [];   // polygons where the terrain never counts as ground (stairwells, the cave)
const MOUTH: CorePoint & { F: number } = { x: -8, z: 0, F: 0 };   // troll cave mouth (z and floor height set below)
const WORLD = { cx: -5, cz: 8, r: 166 };
// region anchors (also used by the region builders and the story)
const REG: {
  fen: CoreEllipse; downs: CoreEllipse; gloam: CoreEllipse; circle: CoreCircle;
  barrow: CorePoint; hollow: CorePoint; field: CorePoint;
} = {
  fen: { x: -100, z: 78, rx: 50, rz: 44 },
  downs: { x: -112, z: -42, rx: 52, rz: 50 },
  gloam: { x: 100, z: -60, rx: 52, rz: 46 },
  circle: { x: -112, z: -61, r: 10 },
  barrow: { x: -140, z: -38 },
  hollow: { x: 118, z: -88 },
  field: { x: -13, z: 108 },
};
function wFen(x: number, z: number): number { return regionW(REG.fen, x, z, 0.35, 0.22); }
function wDowns(x: number, z: number): number { return regionW(REG.downs, x, z, 0.4, 0.2); }
function wGloam(x: number, z: number): number { return regionW(REG.gloam, x, z, 0.4, 0.2); }
function wFields(x: number, z: number): number { return sstep(48, 75, z) * (1 - sstep(-75, -95, x)); }
function longFieldK(x: number, z: number): number { return (1 - sstep(15, 18, Math.abs(x - REG.field.x))) * (1 - sstep(12.5, 15.5, Math.abs(z - REG.field.z))); }
// hilltop beacons (fast-travel wayfires once lit)
const BEACONS: CoreBeacon[] = [[-104, 126, 'heath'], [102, 98, 'meadow'], [126, -18, 'gloamridge'], [-140, 6, 'westridge']];
function segDist(px: number, pz: number, a: readonly number[], b: readonly number[]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
function riverDist(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) best = Math.min(best, segDist(x, z, RIVER[i], RIVER[i + 1]));
  return best;
}
// the mountain's foot line wanders in spurs and bays
function footZ(x: number): number {
  return -51 + 3.6 * Math.sin(x * 0.07 + 0.9) + 2.0 * Math.sin(x * 0.17 + 2.6) + 0.9 * Math.sin(x * 0.41) - 18 * sstep(2, 44, x) - 5 * sstep(-58, -95, x)
    - 26 * sstep(60, 110, x) - 36 * sstep(-80, -130, x)
    + 1.2 * Math.exp(-(((x - MOUTH.x) / 6) ** 2));
}
function terrace(h: number, step: number, a: number): number {
  const q = h / step, i = Math.floor(q), f = q - i;
  return lerp(h, (i + sstep(0.5, 0.93, f)) * step, a);
}
function mountainHA(x: number, z: number): number {
  const u = footZ(x) - z;                   // metres north of the foot
  if (u < -4) return 0;
  const env = 1 - 0.55 * sstep(-6, 42, x) + 0.4 * sstep(90, 140, x);   // lower toward the east, rising again past the Gloamwood
  const cb = 2.2 + 5.5 * fbm2(x * 0.06 + 5, 3.3, 3) + 6 * Math.exp(-(((x - MOUTH.x) / 8) ** 2));   // lowest cliff band
  const cw = 1.4 + 3.5 * fbm2(x * 0.09 - 2, 7.1, 2);
  let p = cb * sstep(-1.2, cw, u) + 11 * sstep(cw, 22, u) + 12 * sstep(14, 46, u) + 14 * sstep(40, 90, u);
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
  h += 0.06 * clamp(-z - 2, 0, 60);                                // climbs toward the mountain
  h += 0.03 * clamp(-x - 14, 0, 60);                               // and the western hills
  h += 0.055 * clamp(z - 4, 0, 50) * (1 - sstep(10, 40, x));       // and the southern woods
  const r = Math.hypot(x * 0.92, z);
  h += sstep(52, 90, r) * (1.0 + fbm2(x * 0.035 + 3, z * 0.035 - 2) * 8.5) * sstep(-30, -5, z);
  h += 2.8 * Math.exp(-((x - 68) ** 2 + (z - 14) ** 2) / 200);    // windmill hill
  return h;
}
// soft 0..1 mask for an ellipse with a wobbly edge
function regionW(R: CoreEllipse, x: number, z: number, edge = 0.3, wob = 0.18): number {
  const d = Math.hypot((x - R.x) / R.rx, (z - R.z) / R.rz) + (fbm2(x * 0.05 + R.x, z * 0.05 - R.z, 2) - 0.5) * wob * 2;
  return 1 - sstep(1 - edge, 1, d);
}
function gauss(x: number, z: number, cx: number, cz: number, r: number): number { return Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r)); }
const BARROWS: CoreBarrow[] = [[-140, -38, 9.5, 4.2], [-126, -24, 5, 2.2], [-150, -58, 6, 2.6], [-131, -56, 4.5, 1.9], [-152, -22, 5.5, 2.4], [-100, -30, 4, 1.6]];
// the far country: absolute heights, before the river, pond and mountain are applied
function farH(x: number, z: number): number {
  const n1 = fbm2(x * 0.024 + 3.1, z * 0.024 - 7.4, 3), n2 = fbm2(x * 0.075 - 1.7, z * 0.075 + 2.3, 3);
  let base = 1.6 + (n1 - 0.5) * 6.5 + (n2 - 0.5) * 1.6;
  let wsum = 1, hsum = base;
  // southern farmland: broad and gentle
  const wf = sstep(48, 75, z) * (1 - sstep(-75, -95, x));
  if (wf > 0) {
    let h = 1.3 + (n1 - 0.5) * 2.6 + (n2 - 0.5) * 0.5 + 0.01 * (z - 60);
    h = lerp(h, 1.25, (1 - sstep(16, 26, Math.hypot((x - REG.field.x) / 1.4, z - REG.field.z))) * 0.85);   // the Long Field lies flat
    hsum += h * wf * 3; wsum += wf * 3;
  }
  // the Wisp Fen: a drowned basin of pools and hummocks
  const wfen = regionW(REG.fen, x, z, 0.35, 0.22);
  if (wfen > 0) {
    const isl = fbm2(x * 0.11 + 31, z * 0.11 - 17, 3), isl2 = fbm2(x * 0.24 + 3, z * 0.24 + 8, 2), big = fbm2(x * 0.03 - 5, z * 0.03 + 9, 2);
    let h = -1.3 + 1.9 * sstep(0.42, 0.58, isl * 0.62 + isl2 * 0.18 + big * 0.2 + 0.02) + 0.25 * (isl2 - 0.5);
    hsum += h * wfen * 10; wsum += wfen * 10;
  }
  // the Barrow Downs: long smooth chalk swells, barrows, the circle on its hill
  const wd = regionW(REG.downs, x, z, 0.4, 0.2);
  if (wd > 0) {
    const s = fbm2(x * 0.016 + 7, z * 0.016 + 2, 3);
    let h = 2.0 + 9.0 * sstep(0.3, 0.75, s) + (n2 - 0.5) * 0.8;
    const cd = Math.hypot(x - REG.circle.x, z - REG.circle.z);
    h = lerp(h, 8.5, 1 - sstep(REG.circle.r + 2, REG.circle.r + 18, cd));       // the circle's hill, flat-topped
    hsum += h * wd * 4; wsum += wd * 4;
  }
  // the Gloamwood: knotted forest hills under the mountain
  const wg = regionW(REG.gloam, x, z, 0.4, 0.2);
  if (wg > 0) {
    const s = fbm2(x * 0.035 - 13, z * 0.035 + 5, 3);
    let h = 2.2 + 6.0 * s + 2.2 * sstep(-30, -100, z);
    h = lerp(h, 3.0, 1 - sstep(14, 26, Math.hypot(x - REG.hollow.x, z - REG.hollow.z)));   // the Hollow: a bowl in the trees
    hsum += h * wg * 4; wsum += wg * 4;
  }
  let h = hsum / wsum;
  // barrow mounds sit on whatever the downs are doing
  for (const [bx, bz, br, bh] of BARROWS) {
    const d = Math.hypot(x - bx, z - bz);
    if (d < br * 1.6) h += bh * (1 - sstep(br * 0.25, br * 1.15, d)) ** 1.2;
  }
  for (const [bx, bz] of BEACONS) {   // each beacon crowns a little hill
    const d = Math.hypot(x - bx, z - bz);
    if (d < 30) h = lerp(h, Math.max(h, 7.5), (1 - sstep(4, 26, d)) * 0.9) + 2.5 * (1 - sstep(0, 24, d));
  }
  // the world's rim: hills and cliffs closing the valley in
  const rw = Math.hypot((x - WORLD.cx) * 0.97, z - WORLD.cz);
  const pass = 1 - sstep(8, 22, Math.abs(x - 7 - (z - 140) * 0.05)) * 1;   // the south road's way in through the hills
  h += sstep(146, 176, rw) * (9 + 14 * fbm2(x * 0.04 + 9, z * 0.04 - 6, 3)) * (1 - pass * sstep(120, 140, z) * 0.85);
  return h;
}
function natH(x: number, z: number): number {
  let near = natNearRaw(x, z) - NAT0;
  near = (near - 0.05 + Math.sqrt((near + 0.05) ** 2 + 0.02)) / 2;    // stay above the water table
  const r = Math.hypot(x * 0.92, z);
  const w = sstep(56, 92, r);
  let h = w > 0 ? lerp(near, farH(x, z), w) : near;
  h = lerp(0.3, h, sstep(POND.r + 1, POND.r + 14, Math.hypot(x - POND.x, z - POND.z)));
  h = lerp(0.35, h, sstep(7, 22, riverDist(x, z)));                // river floodplain
  return h + mountainHA(x, z);
}
{ let s = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j <= 16) { s += natNearRaw(i * 2.5, j * 2.5); n++; } NAT0 = s / n; }
MOUTH.z = Math.round((footZ(MOUTH.x) - 0.3) * 10) / 10;
MOUTH.F = Math.round(natH(MOUTH.x, MOUTH.z + 5) * 10) / 10;

function addPad(o: CorePadSpec): CorePad { // {x, z, ry (rad), hx, hz, m: flat margin, f: falloff, y}
  const d = { hx: 0, hz: 0, m: 1.5, f: 5, ...o };
  const p: CorePad = { ...d, c: Math.cos(o.ry || 0), s: Math.sin(o.ry || 0), reach: Math.hypot(d.hx, d.hz) + d.m + d.f };
  PADS.push(p);
  return p;
}
function padDist(p: CorePad, x: number, z: number): number {
  const dx = x - p.x, dz = z - p.z;
  const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
  return Math.hypot(Math.max(Math.abs(lx) - p.hx, 0), Math.max(Math.abs(lz) - p.hz, 0));
}
function padLevel(x: number, z: number, ry: number, hx: number, hz: number): number { // average natural height over a footprint
  const c = Math.cos(ry), s = Math.sin(ry);
  let sum = 0, n = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const lx = (i / 2) * hx, lz = (j / 2) * hz;
    sum += natH(x + lx * c + lz * s, z - lx * s + lz * c); n++;
  }
  return Math.round((sum / n) * 20) / 20;
}
// the square, the cave mouth (apron + a notch cut into the cliff) and the windmill knoll
addPad({ x: 0, z: 0, m: 10.5, f: 6, y: 0 });
addPad({ x: MOUTH.x, z: MOUTH.z + 4.6, hx: 3.6, hz: 3.0, m: 1.0, f: 5, y: MOUTH.F });
addPad({ x: MOUTH.x, z: MOUTH.z - 1.0, hx: 2.5, hz: 2.6, m: 0.1, f: 1.1, y: MOUTH.F - 0.05 });
addPad({ x: 68, z: 13.5, m: 3.4, f: 4, y: Math.round(natH(68, 13.5) * 20) / 20 });
// meres in the fen: open water round Mother Hesk's island, Bartholomew's island and the cat's island
const MERES: (CoreCircle & { ir: number })[] = [{ x: -118, z: 90, r: 11, ir: 3.6 }, { x: -137, z: 64, r: 7.5, ir: 2.2 }, { x: -92, z: 113, r: 6.5, ir: 1.9 }];
for (const m of MERES) { addPad({ x: m.x, z: m.z, m: m.r, f: 4, y: -1.15 }); addPad({ x: m.x, z: m.z, m: m.ir, f: 1.4, y: 0.32 }); }
// the stone circle's hilltop and the Hollow's floor
addPad({ x: REG.circle.x, z: REG.circle.z, m: REG.circle.r + 1.5, f: 6, y: Math.round(natH(REG.circle.x, REG.circle.z) * 10) / 10 });
addPad({ x: REG.hollow.x, z: REG.hollow.z, m: 12.5, f: 6, y: Math.round(natH(REG.hollow.x, REG.hollow.z) * 10) / 10 });
for (const [bx, bz] of BEACONS) addPad({ x: bx, z: bz, m: 3.2, f: 3, y: Math.round(natH(bx, bz) * 10) / 10 });

function terrainHA(x: number, z: number): number {
  let h = natH(x, z);
  for (const p of PADS) {
    if (Math.abs(x - p.x) > p.reach || Math.abs(z - p.z) > p.reach) continue;
    const d = padDist(p, x, z);
    if (d < p.m + p.f) h = lerp(p.y, h, sstep(p.m, p.m + p.f, d));
  }
  const rd = riverDist(x, z);
  if (rd < 8.2) h = lerp(-1.75, h, sstep(3.4, 8.0, rd));
  const pdd = Math.hypot(x - POND.x, z - POND.z);
  if (pdd < POND.r + 3) h = lerp(-1.35, h, sstep(POND.r - 2.8, POND.r + 2.2, pdd));
  return h;
}

// Height cache: once every building has claimed its level ground the whole terrain is baked
// into a 1 m grid. The ground mesh is built from exactly these samples and terrainH
// interpolates them along the same triangles, so feet, props and physics sit on the visible
// surface, and the per-frame cost is a couple of array reads.
interface CoreHeightCache {
  x0: number; z0: number; x1: number; z1: number; st: number; nx: number; nz: number;
  h: Float32Array | null; m: Float32Array | null;
}
const HC: CoreHeightCache = { x0: -192, z0: -182, x1: 192, z1: 200, st: 1, nx: 0, nz: 0, h: null, m: null };
function bakeTerrain(): void {
  HC.nx = Math.round((HC.x1 - HC.x0) / HC.st) + 1; HC.nz = Math.round((HC.z1 - HC.z0) / HC.st) + 1;
  const h = new Float32Array(HC.nx * HC.nz), m = new Float32Array(HC.nx * HC.nz);
  for (let j = 0; j < HC.nz; j++) for (let i = 0; i < HC.nx; i++) {
    const x = HC.x0 + i * HC.st, z = HC.z0 + j * HC.st, k = j * HC.nx + i;
    h[k] = terrainHA(x, z); m[k] = mountainHA(x, z);
  }
  HC.h = h; HC.m = m;
}
function hcSample(arr: Float32Array, x: number, z: number): number | null {
  const fx = (x - HC.x0) / HC.st, fz = (z - HC.z0) / HC.st;
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= HC.nx - 1 || j >= HC.nz - 1) return null;
  const u = fx - i, v = fz - j, k = j * HC.nx + i;
  const a = arr[k], b = arr[k + 1], c = arr[k + HC.nx], d = arr[k + HC.nx + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
function terrainH(x: number, z: number): number {
  if (HC.h) { const v = hcSample(HC.h, x, z); if (v !== null) return v; }
  return terrainHA(x, z);
}
function mountainH(x: number, z: number): number {
  if (HC.m) { const v = hcSample(HC.m, x, z); if (v !== null) return v; }
  return mountainHA(x, z);
}
function inWorld(x: number, z: number): boolean { return Math.hypot(x - WORLD.cx, z - WORLD.cz) < WORLD.r; }

// a carve can stop at a height (maxY: whoever walks on the hill above it stays on the hill) and
// can be switched off altogether (when: the barrow stays sealed until its door opens)
function addCarve(pts: CoreVec2[], o: { maxY?: number; when?: () => boolean } = {}): CoreCarve { const c: CoreCarve = { pts, maxY: o.maxY, when: o.when, minx: Infinity, maxx: -Infinity, minz: Infinity, maxz: -Infinity }; polyBounds(c, pts); CARVES.push(c); return c; }
function inCarve(x: number, z: number, y?: number, always?: boolean): boolean {
  for (const c of CARVES) {
    if (x < c.minx || x > c.maxx || z < c.minz || z > c.maxz) continue;
    if (y !== undefined && c.maxY !== undefined && y > c.maxY) continue;
    if (c.when && !always && !c.when()) continue;
    if (pip(c.pts, x, z)) return true;
  }
  return false;
}

interface CoreGroundHit { h: number; blocked: boolean; water: boolean; surf: CoreWalkSurface | null; under: boolean }
const _wq: CoreWalkSurface[] = [], _cq: CoreCollider[] = [];
const GROUND: CoreGroundHit = { h: 0, blocked: false, water: false, surf: null, under: false };
// ground under (x, z) for something standing at height y. Underground (well below the
// terrain surface) or inside a carved stairwell/cave the terrain is ignored and only
// walkable surfaces count; with nothing to stand on the spot is blocked.
function groundAt(x: number, z: number, y: number, out: CoreGroundHit = GROUND): CoreGroundHit {
  const th = terrainH(x, z);
  const under = y < th - 1.0 || (CARVES.length > 0 && inCarve(x, z, y));
  let best = under ? -Infinity : th, blocked = false, surf: CoreWalkSurface | null = null;
  gridQuery(PHYS.wgrid, x, z, 0, _wq);
  for (const s of _wq) {
    const h = walkHeight(s, x, z);
    if (h === null) continue;
    if (h <= y + STEP) { if (h > best) { best = h; surf = s; } }
    else if (h < y + HEADROOM) blocked = true;
  }
  if (best === -Infinity) { best = y; blocked = true; }
  out.h = best; out.blocked = blocked; out.surf = surf; out.under = under;
  out.water = !surf && !under && th < WATER_Y - 0.16;
  return out;
}
function pushOut(p: CorePoint, r: number, y0: number, y1: number): void {
  for (let it = 0; it < 3; it++) {
    let moved = false;
    gridQuery(PHYS.cgrid, p.x, p.z, r + 0.5, _cq);
    for (const c of _cq) {
      if (c.y1 < y0 || c.y0 > y1 || c.off) continue;
      if (c.t === 1) {
        const dx = p.x - c.cx, dz = p.z - c.cz, d = Math.hypot(dx, dz), m = r + c.r;
        if (d < m) {
          if (d > 1e-5) { p.x += (dx / d) * (m - d); p.z += (dz / d) * (m - d); }
          else p.x += m;
          moved = true;
        }
        continue;
      }
      const dx = p.x - c.cx, dz = p.z - c.cz;
      const lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
      const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
      let ex = lx - qx, ez = lz - qz;
      const d2 = ex * ex + ez * ez;
      if (d2 >= r * r) continue;
      if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; ex *= k; ez *= k; }
      else {
        const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
        if (px < pz) { ex = (lx >= 0 ? 1 : -1) * (px + r); ez = 0; } else { ez = (lz >= 0 ? 1 : -1) * (pz + r); ex = 0; }
      }
      p.x += ex * c.c - ez * c.s;
      p.z += ex * c.s + ez * c.c;
      moved = true;
    }
    const wx = p.x - WORLD.cx, wz = p.z - WORLD.cz, rr = Math.hypot(wx, wz);
    if (rr > WORLD.r) { p.x = WORLD.cx + wx * WORLD.r / rr; p.z = WORLD.cz + wz * WORLD.r / rr; }
    if (!moved) break;
  }
}

// character controller: slide along colliders, climb ramps, block steps & water
interface CoreMover { x: number; y: number; z: number; r: number; vy?: number; floorSurf?: CoreWalkSurface | null }
const _mp: CorePoint = { x: 0, z: 0 }, _mg: CoreGroundHit = { h: 0, blocked: false, water: false, surf: null, under: false };
function tryMove(ch: CoreMover, nx: number, nz: number): boolean {
  _mp.x = nx; _mp.z = nz;
  pushOut(_mp, ch.r, ch.y + 0.3, ch.y + 1.55);
  groundAt(_mp.x, _mp.z, ch.y, _mg);
  if (_mg.blocked || _mg.h > ch.y + STEP || _mg.water) return false;
  if (!_mg.surf && !_mg.under) {   // bare hillside: too steep to climb, and the high mountain is off limits
    const rise = _mg.h - ch.y;
    if (rise > 0.02 && rise > Math.max(Math.hypot(_mp.x - ch.x, _mp.z - ch.z), 0.01) * 0.95) return false;
    if (mountainH(_mp.x, _mp.z) > 9.5) return false;
  }
  return true;
}
function moveChar(ch: CoreMover, dx: number, dz: number, dt: number): boolean {
  let ok = tryMove(ch, ch.x + dx, ch.z + dz);
  if (!ok && (dx || dz)) ok = tryMove(ch, ch.x + dx, ch.z) || tryMove(ch, ch.x, ch.z + dz);
  if (!ok) { ok = tryMove(ch, ch.x, ch.z); if (!ok) return false; }
  const mvx = _mp.x - ch.x, mvz = _mp.z - ch.z;
  ch.x = _mp.x; ch.z = _mp.z;
  const h = _mg.h;
  if (h >= ch.y - DROP && (ch.vy || 0) >= -0.01) { ch.y = h; ch.vy = 0; }
  else {
    ch.vy = (ch.vy || 0) - 24 * dt;
    ch.y = Math.max(h, ch.y + ch.vy * dt);
    if (ch.y <= h + 1e-4) { ch.y = h; ch.vy = 0; }
  }
  ch.floorSurf = _mg.surf;
  return Math.hypot(mvx, mvz) > 1e-5;
}
