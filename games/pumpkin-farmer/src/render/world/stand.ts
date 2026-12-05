// The farm stand with its live farm-name sign, and the red wagon in the corral.
import * as THREE from "three";
import {
  PI,
  M,
  C,
  PC,
  rng,
  part,
  mergeLocal,
  liveTex,
  PG,
  BOX,
  CYL,
  CYL8,
} from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import { noShadow, type Stage, type XZ } from "./stage.js";

export const DEFAULT_FARM_NAME = "Quarter Sun Cove Pumpkins";

function farmSign() {
  const sign = liveTex(512, 96, (g, w, h, name: string) => {
    g.fillStyle = "#efe8d8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3f4c43";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    let px = 40;
    g.font = `700 ${px}px Georgia, serif`;
    while (g.measureText(name).width > w - 70 && px > 18)
      g.font = `700 ${--px}px Georgia, serif`;
    g.fillText(name, w / 2, 48 + px * 0.35);
    g.fillStyle = "#d9782d";
    g.beginPath();
    g.arc(22, 48, 10, 0, 7);
    g.arc(w - 22, 48, 10, 0, 7);
    g.fill();
  });
  sign.paint(DEFAULT_FARM_NAME);
  return sign;
}

export function buildStand({ hero }: Stage) {
  const sign = farmSign(),
    r = rng(202),
    g = hero("stand", PLACES.stand.x, 0, PLACES.stand.z);
  const wood = C(0x9b8774),
    drift = C(0xb1aa9c);
  part(BOX, wood, [0, 0.48, 0.2], [3.2, 0.95, 0.9], [0, 0, 0], g);
  for (const [dx, dz] of [
    [-1.55, -0.3],
    [1.55, -0.3],
    [-1.55, 0.6],
    [1.55, 0.6],
  ] satisfies XZ[])
    part(CYL, drift, [dx, 1.15, dz], [0.06, 2.3, 0.06], [0, 0, 0], g);
  for (let i = 0; i < 6; i++)
    part(
      BOX,
      C(i % 2 ? 0xf1ede4 : 0x8fb9b1),
      [-1.5 + 0.6 * i + 0.3, 2.35, 0.15],
      [0.6, 0.08, 1.6],
      [0.22, 0, 0],
      g,
    );
  // the sign hangs from the canopy's front edge (the prototype had it under the canopy, where the overhead
  // camera can't see it, and the new-farm flow repaints it in front of the player)
  noShadow(
    part(
      new THREE.PlaneGeometry(3.0, 0.56),
      M(0xffffff, { map: sign.tex, flatShading: false }),
      [0, 1.9, 0.99],
      [1, 1, 1],
      [-0.12, 0, 0],
      g,
    ),
  );
  for (let i = 0; i < 5; i++)
    part(
      PG,
      PC(r.pick([0xe6913f, 0xf0e7d6, 0xeaa04a])),
      [-1.2 + i * 0.32, 0.96, 0.35],
      [0.15, 0.15, 0.15],
      [0, r.rand() * 6, 0],
      g,
    );
  const honey = M(0xd9a443, {
    roughness: 0.3,
    emissive: 0x6a3a00,
    emissiveIntensity: 0.25,
  });
  for (let i = 0; i < 4; i++)
    noShadow(
      part(
        CYL8,
        honey,
        [0.5 + i * 0.22, 1.04, 0.05],
        [0.07, 0.17, 0.07],
        [0, 0, 0],
        g,
      ),
    );
  part(CYL8, C(0xc79a62), [1.2, 0.99, 0.4], [0.2, 0.06, 0.2], [0, 0, 0], g);
  mergeLocal(g, true);
  return { sign };
}

/** The wagon is its own group so the season slice can hide or move it. */
export function buildWagon({ root }: Stage) {
  const r = rng(203),
    wagon = new THREE.Group();
  wagon.position.set(PLACES.corral.x, 0, PLACES.corral.z);
  wagon.rotation.y = 0.2;
  root.add(wagon);
  part(BOX, C(0xa6574a), [0, 0.42, 0], [1.0, 0.28, 0.6], [0, 0, 0], wagon);
  for (const [dx, dz] of [
    [-0.35, -0.3],
    [0.35, -0.3],
    [-0.35, 0.3],
    [0.35, 0.3],
  ] satisfies XZ[])
    part(
      CYL8,
      C(0x3e3b38),
      [dx, 0.17, dz],
      [0.17, 0.06, 0.17],
      [PI / 2, 0, 0],
      wagon,
    );
  for (let i = 0; i < 3; i++)
    part(
      PG,
      PC(0xd8762c),
      [-0.25 + i * 0.25, 0.55, r.rr(-0.1, 0.1)],
      [0.17, 0.17, 0.17],
      [0, r.rand() * 6, 0],
      wagon,
    );
  mergeLocal(wagon, true);
  return wagon;
}
