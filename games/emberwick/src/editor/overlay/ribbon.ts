// ---- a flat ribbon lying on the ground along a line --------------------------------------------
import * as THREE from "three";
import { TAU, lerp } from "../../core/shared.js";
import { WATER_Y } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import type { EditorPoint } from "../../areas/types.js";
import type { EditorOpts } from "../types-state.js";

const RIBBON_STEP = 0.8;
const RIBBON_LIFT = 0.07;
const RIBBON_RENDER_ORDER = 20;
const RIBBON_MIN_SEGMENT = 1e-4;
const ROUND_JOINT_SEGMENTS = 12;

// Height of the ground the ribbon follows: the terrain, but never below the water.
const ribbonGroundY = (x: number, z: number, lift: number) =>
  Math.max(terrainH(x, z), WATER_Y) + lift;

// Two triangles for the quad between the cross-sections at a and b.
function pushRibbonQuad(
  P: number[],
  a: EditorPoint,
  ya: number,
  b: EditorPoint,
  yb: number,
  nx: number,
  nz: number,
) {
  const [xa, za] = a;
  const [xb, zb] = b;
  P.push(xa + nx, ya, za + nz, xa - nx, ya, za - nz, xb + nx, yb, zb + nz);
  P.push(xb + nx, yb, zb + nz, xa - nx, ya, za - nz, xb - nx, yb, zb - nz);
}

// Round joints, so a bent line doesn't crack at its corners.
function pushRoundJoint(
  P: number[],
  x: number,
  z: number,
  y: number,
  radius: number,
) {
  for (let k = 0; k < ROUND_JOINT_SEGMENTS; k++) {
    const a0 = (k / ROUND_JOINT_SEGMENTS) * TAU;
    const a1 = ((k + 1) / ROUND_JOINT_SEGMENTS) * TAU;
    P.push(x, y, z);
    P.push(x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius);
    P.push(x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius);
  }
}

// Dashed when `dash` is the dash length; the dash pattern runs on along the whole line.
export function edRibbon(
  pts: EditorPoint[],
  closed: boolean,
  w: number,
  mat: THREE.Material,
  o: EditorOpts = {},
) {
  const P: number[] = [];
  const step = o.step ?? RIBBON_STEP;
  const lift = o.lift ?? RIBBON_LIFT;
  const dash = o.dash || 0;
  const seq = closed && pts[0] ? [...pts, pts[0]] : pts;
  let run = 0;
  for (let i = 0; i < seq.length - 1; i++) {
    const [x0, z0] = seq[i]!;
    const [x1, z1] = seq[i + 1]!;
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < RIBBON_MIN_SEGMENT) continue;
    const pieces = Math.max(1, Math.ceil(length / step));
    const nx = ((-(z1 - z0) / length) * w) / 2;
    const nz = (((x1 - x0) / length) * w) / 2;
    for (let k = 0; k < pieces; k++) {
      const ta = k / pieces;
      const tb = (k + 1) / pieces;
      if (dash && Math.floor((run + ta * length) / dash) % 2 === 1) continue;
      const xa = lerp(x0, x1, ta);
      const za = lerp(z0, z1, ta);
      const xb = lerp(x0, x1, tb);
      const zb = lerp(z0, z1, tb);
      const ya = ribbonGroundY(xa, za, lift);
      const yb = ribbonGroundY(xb, zb, lift);
      pushRibbonQuad(P, [xa, za], ya, [xb, zb], yb, nx, nz);
    }
    run += length;
  }
  if (o.round) {
    for (const [x, z] of seq)
      pushRoundJoint(P, x, z, ribbonGroundY(x, z, lift), w / 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.renderOrder = o.order ?? RIBBON_RENDER_ORDER;
  mesh.frustumCulled = false;
  return mesh;
}
