// Hay bales, fences, the scarecrow, the sail's posts and the cypress trees.
import * as THREE from "three";
import {
  PI,
  rng,
  M,
  C,
  part,
  mergeLocal,
  instanced,
  ICO0,
  ICO1,
  CYL,
  CONE,
  CYL8,
  BOX,
} from "../kit.js";
import { PLACES, ROAD } from "../../sim/layout.js";
import { BALES, CYPRESSES, sailCorners } from "./placements.js";
import type { N5, Stage, XZ } from "./stage.js";

export function buildHay({ root }: Stage) {
  const r = rng(500);
  instanced(
    new THREE.BoxGeometry(1, 0.5, 0.62).translate(0, 0.25, 0),
    M(0xffffff),
    BALES,
    ([x, z, lvl, ry], d) => {
      d.position.set(x, lvl * 0.5, z);
      d.rotation.y = ry + r.rr(-0.06, 0.06);
      return r.pick([0xd8bc72, 0xd2b569, 0xddc37c]);
    },
    true,
    root,
  );
}

export function buildFences({ root }: Stage) {
  const r = rng(501),
    posts: XZ[] = [],
    rails: N5[] = [];
  const fence = (pts: XZ[]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i],
        p1 = pts[i + 1];
      if (!p0 || !p1) continue;
      const [ax, az] = p0,
        [bx, bz] = p1,
        L = Math.hypot(bx - ax, bz - az),
        n = Math.max(1, Math.round(L / 1.2));
      for (let k = 0; k <= n; k++)
        posts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
      for (let k = 0; k < n; k++)
        for (const y of [0.35, 0.72])
          rails.push([
            ax + ((bx - ax) * (k + 0.5)) / n,
            y,
            az + ((bz - az) * (k + 0.5)) / n,
            L / n,
            Math.atan2(bz - az, bx - ax),
          ]);
    }
  };
  fence([
    [-19.6, 19.6],
    [8.0, 19.6],
  ]);
  fence([
    [-19.6, -19.6],
    [-19.6, -5.8],
  ]);
  fence([
    [-19.6, -3.4],
    [-19.6, 19.6],
  ]);
  // the patch's front: the fence stops at the little gate and starts again past the main gate; between them, the open
  // front where cars pull up (the drop-off)
  fence([
    [-9.8, -3.4],
    [PLACES.standGate.x0, -3.4],
  ]);
  fence([
    [ROAD.front[1], -3.4],
    [6.6, -3.4],
  ]);
  const fenceMat = M(0xb1aa9c);
  instanced(
    new THREE.BoxGeometry(0.13, 0.95, 0.13).translate(0, 0.47, 0),
    fenceMat,
    posts,
    ([x, z], d) => {
      d.position.set(x, 0, z);
      d.rotation.y = r.rr(-0.2, 0.2);
    },
    true,
    root,
  );
  instanced(
    BOX,
    fenceMat,
    rails,
    ([x, y, z, L, a], d) => {
      d.position.set(x, y, z);
      d.rotation.y = -a;
      d.scale.set(L, 0.07, 0.05);
    },
    true,
    root,
  );
}

/** Posts at the shade sail's corners; the cloth itself is giant state. */
export function buildSailPosts({ statics }: Stage) {
  for (const [x, y, z] of sailCorners)
    part(CYL, C(0xb1aa9c), [x, y / 2, z], [0.07, y, 0.07], [0, 0, 0], statics);
}

export function buildScarecrow({ hero }: Stage) {
  const S = hero("scarecrow", PLACES.scarecrow.x, 0, PLACES.scarecrow.z, -0.5);
  part(CYL, C(0x9b8774), [0, 1.15, 0], [0.05, 2.3, 0.05], [0, 0, 0], S);
  part(BOX, C(0x8a5a4a), [0, 1.45, 0], [0.62, 0.72, 0.3], [0, 0, 0], S);
  part(BOX, C(0x6f8b7b), [0, 1.0, 0], [0.56, 0.3, 0.28], [0, 0, 0], S);
  for (const sx of [-1, 1]) {
    part(
      BOX,
      C(0x8a5a4a),
      [sx * 0.58, 1.68, 0],
      [0.62, 0.2, 0.22],
      [0, 0, sx * 0.1],
      S,
    );
    part(
      CONE,
      C(0xe2c26b),
      [sx * 0.95, 1.7, 0],
      [0.09, 0.2, 0.09],
      [0, 0, (sx * -PI) / 2],
      S,
    );
  }
  part(ICO1, C(0xcdb68a), [0, 2.05, 0], [0.27, 0.27, 0.27], [0, 0, 0], S);
  part(
    ICO0,
    C(0x2d2c30),
    [-0.09, 2.08, 0.24],
    [0.035, 0.035, 0.02],
    [0, 0, 0],
    S,
  );
  part(
    ICO0,
    C(0x2d2c30),
    [0.09, 2.08, 0.24],
    [0.035, 0.035, 0.02],
    [0, 0, 0],
    S,
  );
  // the hat spins when tapped, so it stays its own little mesh
  const hat = new THREE.Group();
  hat.position.set(0, 2.27, 0);
  hat.rotation.z = 0.12;
  hat.userData.keep = true;
  S.add(hat);
  part(CYL8, C(0xc9a75e), [0, 0, 0], [0.42, 0.04, 0.42], [0, 0, 0], hat);
  part(CONE, C(0xc9a75e), [0, 0.18, 0], [0.24, 0.36, 0.24], [0, 0, 0], hat);
  mergeLocal(S, true);
  mergeLocal(hat);
  return { hat };
}

export function buildCypresses({ statics }: Stage) {
  const r = rng(600);
  const cypress = (x: number, y: number, z: number, s: number) => {
    part(
      CYL,
      C(0x6b5a4a),
      [x + 0.15 * s, y + 0.9 * s, z],
      [0.14 * s, 1.8 * s, 0.14 * s],
      [0, 0, 0.22],
      statics,
    );
    for (const [dx, dy, sx, sy, sz] of [
      [-0.1, 1.5, 1.3, 0.5, 0.95],
      [-0.5, 2.0, 1.1, 0.45, 0.85],
      [0.2, 2.3, 0.9, 0.42, 0.7],
      [-0.9, 1.7, 0.7, 0.38, 0.6],
    ] satisfies N5[]) {
      part(
        ICO0,
        C(r.pick([0x5f7a5c, 0x6e8a69, 0x587254])),
        [x + dx * s, y + dy * s, z + r.rr(-0.2, 0.2)],
        [sx * s, sy * s, sz * s],
        [0, r.rand() * 3, 0],
        statics,
      );
    }
  };
  for (const [x, y, z, s] of CYPRESSES) cypress(x, y, z, s);
}
