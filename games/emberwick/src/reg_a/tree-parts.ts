// Shared parts for the tree kinds. Each helper draws into the current variant batch.
import type * as THREE from "three";
import { TAU, pick, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { cyl, sph } from "../core/geometry/primitives.js";

export function addTrunk(
  height: number,
  baseRadius: number,
  topRadius: number,
  color: THREE.ColorRepresentation,
): void {
  cyl(0, 0, 0, topRadius, baseRadius, height, 7, color, PAT.BARK);
}

export function addBranches(
  trunkHeight: number,
  scale: number,
  color: THREE.ColorRepresentation,
  count = 3,
): void {
  for (let i = 0; i < count; i++) {
    const heading = rnd(0, TAU);
    const length = rnd(0.7, 1.1) * scale;
    cyl(
      0,
      trunkHeight * rnd(0.55, 0.8),
      0,
      0.05 * scale,
      0.1 * scale,
      length,
      5,
      color,
      PAT.BARK,
      {
        ry: heading,
        rz: 0.9,
      },
    );
  }
}

// A crown of overlapping leaf blobs: one big blob on top, the rest ringed round it.
export function addCanopy(
  trunkHeight: number,
  crownRadius: number,
  palette: number[],
  blobCount = 5,
  squash = 0.9,
): void {
  for (let i = 0; i < blobCount; i++) {
    const isTopBlob = i === 0;
    const heading = (i / blobCount) * TAU + rnd(-0.4, 0.4);
    const ringDistance = isTopBlob ? 0 : crownRadius * rnd(0.6, 0.85);
    const lift = crownRadius * (isTopBlob ? 0.55 : rnd(0.0, 0.45));
    const blobRadius = crownRadius * (isTopBlob ? 1.15 : rnd(0.8, 1.0));
    sph(
      Math.cos(heading) * ringDistance,
      trunkHeight + lift,
      Math.sin(heading) * ringDistance,
      blobRadius,
      vary(pick(palette), 0.1),
      PAT.LEAF,
      { det: 1, jit: 0.18, sway: 0.7, sy: squash },
    );
  }
}
