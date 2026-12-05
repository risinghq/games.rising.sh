import type * as THREE from "three";
import type { BuildingKind } from "../../../sim/types";
import type { ModelDef } from "../../three/model-kit";

/** Roof heights over a 3×3 grid across the middle half of each kind of building, found once per kind. */
const roofs = new Map<BuildingKind, Float32Array>();
/** roofOf's sample points (three close together per grid point) and the highest surface over each. */
const roofX = new Float32Array(27);
const roofZ = new Float32Array(27);
const roofH = new Float32Array(27);
const roofMid = [0, 0, 0];

/**
 * Where smoke leaves a damaged building's roof: heights (above the model's
 * base) at a 3×3 grid spanning the middle half of its footprint — the top
 * surface of the model, hull and turret, over each point. Each is the median
 * of three nearby points, so a lone mast or antenna doesn't count as roof.
 * One pass over the triangles, well under a millisecond a kind: it runs the
 * first time each kind appears, maybe mid-match (a raycaster, with a hit
 * object per surface crossed, took up to ~20 ms, and several times that on
 * a phone).
 */
export function roofOf(
  kind: BuildingKind,
  def: ModelDef,
  size: number,
): Float32Array {
  let r = roofs.get(kind);
  if (r) return r;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 3; k++) {
        const n = (j * 3 + i) * 3 + k;
        roofX[n] = ((i - 1) * size) / 4 + (k === 1 ? 0.12 : 0);
        roofZ[n] = ((j - 1) * size) / 4 + (k === 2 ? 0.12 : 0);
        roofH[n] = 0;
      }
  topsOf(def.hull, 0, 0, 0);
  if (def.turret) topsOf(def.turret, ...def.mount);
  r = new Float32Array(9);
  for (let n = 0; n < 9; n++) {
    for (let k = 0; k < 3; k++) roofMid[k] = roofH[n * 3 + k]!;
    roofMid.sort((a, b) => a - b);
    r[n] = roofMid[1]!;
  }
  roofs.set(kind, r);
  return r;
}

/** Raise each of roofOf's sample points to the height of any triangle of `geo` (moved by ox, oy, oz) above it. */
function topsOf(
  geo: THREE.BufferGeometry,
  ox: number,
  oy: number,
  oz: number,
): void {
  const pos = geo.getAttribute("position");
  const index = geo.getIndex();
  const n = index ? index.count : pos.count;
  for (let t = 0; t + 2 < n; t += 3) {
    const a = index ? index.getX(t) : t;
    const b = index ? index.getX(t + 1) : t + 1;
    const c = index ? index.getX(t + 2) : t + 2;
    const ax = pos.getX(a) + ox,
      az = pos.getZ(a) + oz;
    const bx = pos.getX(b) + ox,
      bz = pos.getZ(b) + oz;
    const cx = pos.getX(c) + ox,
      cz = pos.getZ(c) + oz;
    // (seen from above, edge-on walls cover nothing)
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.min(ax, bx, cx),
      x1 = Math.max(ax, bx, cx);
    const z0 = Math.min(az, bz, cz),
      z1 = Math.max(az, bz, cz);
    for (let s = 0; s < 27; s++) {
      const px = roofX[s]!;
      const pz = roofZ[s]!;
      if (px < x0 || px > x1 || pz < z0 || pz > z1) continue;
      const u = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d;
      const v = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const h =
        u * (pos.getY(a) + oy) +
        v * (pos.getY(b) + oy) +
        (1 - u - v) * (pos.getY(c) + oy);
      if (h > roofH[s]!) roofH[s] = h;
    }
  }
}
