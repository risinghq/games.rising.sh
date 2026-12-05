import * as THREE from "three";
import {
  C,
  PM,
  part,
  mergeLocal,
  rng,
  disposeTree,
  BOX,
  CYL8,
  ICO1,
} from "../kit.js";
import type { WeighoffCtx } from "./context.js";

/** The raccoons' disguise of the year: a tarp, a beach ball, a trench coat, a hollow pumpkin; from year 5, the real thing. */
export function createGag({ root, fruitGeo }: WeighoffCtx) {
  const r = rng(7701);
  let gag: THREE.Group | null = null;

  return {
    get group() {
      return gag;
    },
    hide() {
      if (gag) gag.visible = false;
    },
    build(year: number) {
      if (gag) {
        root.remove(gag);
        disposeTree(gag);
      }
      gag = new THREE.Group();
      root.add(gag);
      if (year === 1) {
        for (const [dx, dz] of [
          [-0.35, 0.1],
          [0.3, 0.15],
          [0, -0.3],
        ] satisfies [number, number][])
          part(
            ICO1,
            C(0x5d7fa0),
            [dx, 0.32, dz],
            [0.42, 0.34, 0.42],
            [0, r.rand(), 0],
            gag,
          );
        part(
          BOX,
          C(0x4d6b8a),
          [0.05, 0.45, 0.0],
          [1.0, 0.06, 0.9],
          [0.1, 0.3, 0.05],
          gag,
        );
      } else if (year === 2) {
        part(
          new THREE.SphereGeometry(0.5, 16, 10),
          PM(0xe0843a),
          [0, 0.5, 0],
          [1, 1, 1],
          [0, 0, 0],
          gag,
        );
        part(
          new THREE.TorusGeometry(0.5, 0.06, 6, 24),
          PM(0xf4efe4),
          [0, 0.5, 0],
          [1, 1, 1],
          [0, 0, 0.4],
          gag,
        );
      } else if (year === 3) {
        part(
          new THREE.CylinderGeometry(0.28, 0.5, 1.6, 8),
          C(0x8a6e4e),
          [0, 0.8, 0],
          [1, 1, 1],
          [0, 0, 0],
          gag,
        );
        part(
          ICO1,
          C(0x8f8b86),
          [0, 1.78, 0.02],
          [0.3, 0.27, 0.28],
          [0, 0, 0],
          gag,
        );
        part(
          ICO1,
          C(0x2f2b29),
          [0, 1.8, 0.2],
          [0.24, 0.07, 0.1],
          [0, 0, 0],
          gag,
        );
        part(CYL8, C(0x3a302a), [0, 2.05, 0], [0.3, 0.05, 0.3], [0, 0, 0], gag);
        part(
          CYL8,
          C(0x3a302a),
          [0, 2.15, 0],
          [0.18, 0.18, 0.18],
          [0, 0, 0],
          gag,
        );
      } else {
        part(
          fruitGeo,
          PM(0xd98a3e),
          [0, 0, 0],
          [0.62, 0.62, 0.62],
          [0, 0, 0],
          gag,
        );
        part(
          ICO1,
          C(0x8f8b86),
          [0.05, 0.72, 0.05],
          [0.18, 0.16, 0.17],
          [0, 0, 0],
          gag,
        );
        part(
          ICO1,
          C(0x2f2b29),
          [0.05, 0.74, 0.19],
          [0.15, 0.045, 0.06],
          [0, 0, 0],
          gag,
        );
      }
      mergeLocal(gag);
    },
  };
}
