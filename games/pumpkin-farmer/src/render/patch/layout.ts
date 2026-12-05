// The fixed, seeded layout: where each row's slots, leaves, vines, blossoms, brambles, rot and bugs sit, and the barn pile.
import * as THREE from "three";
import { PI, rng } from "../kit.js";
import { rowZ, PLACES } from "../../sim/layout.js";
import { bugSpot } from "../../sim/patch.js";
import {
  N,
  SLOTS,
  LEAF_X,
  VINES,
  BLOOMS,
  BUGS,
  ROT,
  BRAM,
  CANES,
  BERRIES,
  PILE,
  LEAF_COLS,
  type SlotKind,
} from "./constants.js";

export function buildLayout() {
  return Array.from({ length: N }, (_, r) => {
    const z = rowZ(r),
      R = rng(5000 + r * 37);
    const slotsFor = (kind: SlotKind) => {
      const S = SLOTS[kind],
        step = 15.3 / S;
      const s = Array.from({ length: S }, (_, i) => ({
        x: -9.1 + (i + 0.5) * step + R.rr(-0.22, 0.22) * step,
        z: z + R.rr(-0.35, 0.35),
        rx: R.rr(-0.08, 0.08),
        ry: R.rand() * PI * 2,
        rz: R.rr(-0.08, 0.08),
        u: R.rand(),
        c: R.rand(),
        sr: R.rr(-0.3, 0.3),
        sx: R.rr(-0.4, 0.4),
      }));
      const order = s.map((_, i) => i).sort(() => R.rand() - 0.5);
      return { s, order };
    };
    const leaf = [];
    for (let k = 0; k < LEAF_X; k++)
      for (const side of [-1, 1])
        leaf.push({
          k,
          side,
          x: -9.3 + k * 0.42 + R.rr(-0.15, 0.15),
          zo: R.rr(0.25, 0.7),
          s: R.rr(0.32, 0.5),
          y: R.rr(0.18, 0.4),
          rx: R.rr(-0.5, 0.2),
          ry: R.rand() * PI * 2,
          rz: R.rr(-0.3, 0.3),
          c: R.pick(LEAF_COLS),
          mil: R.rand(),
        });
    const vine = Array.from({ length: VINES }, (_, i) => ({
      x0: -9.4 + i,
      z0: z + R.rr(-0.15, 0.15),
      x1: -8.4 + i,
      z1: z + R.rr(-0.15, 0.15),
    }));
    const bloom = Array.from(
      { length: BLOOMS },
      () => new THREE.Vector3(R.rr(-9.2, 6.2), 0.32, z + R.rr(-0.3, 0.3)),
    );
    const bramble = Array.from({ length: BRAM }, (_, i) => ({
      x: -9.2 + i * 0.88 + R.rr(-0.3, 0.3),
      z: z + R.rr(-0.45, 0.45),
      s: R.rr(0.38, 0.62),
      sy: R.rr(0.5, 0.75),
      ry: R.rand() * 3,
      c: R.pick([0x55603f, 0x4d5a3a, 0x5f6a43, 0x5a5236, 0x4a5538]),
    }));
    const cane = Array.from({ length: CANES }, () => ({
      x: R.rr(-9.3, 6.3),
      z: z + R.rr(-0.6, 0.6),
      h: R.rr(0.6, 1.1),
      rx: R.rr(-0.9, 0.9),
      rz: R.rr(-0.9, 0.9),
    }));
    const berry = Array.from({ length: BERRIES }, () => ({
      x: R.rr(-9.2, 6.2),
      z: z + R.rr(-0.5, 0.5),
      y: R.rr(0.25, 0.5),
    }));
    const rot = Array.from({ length: ROT }, () => ({
      x: R.rr(-9, 6),
      z: z + R.rr(-0.4, 0.4),
      s: R.rr(0.26, 0.38),
      ry: R.rand() * 3,
      c: R.pick([0x3f3a2c, 0x4a4434, 0x6f7358, 0x5a4a34]),
    }));
    const cluster = bugSpot(r); // squash bugs gather around one spot on the row (the bug pin points at it)
    const bug = Array.from({ length: BUGS }, () => ({
      dx: R.rr(-0.9, 0.9),
      dz: R.rr(-0.55, 0.55),
      a: R.rand() * 6,
      sp: R.rr(0.6, 1.4),
      r: R.rr(0.05, 0.16),
    }));
    return {
      z,
      large: slotsFor("large"),
      mini: slotsFor("mini"),
      leaf,
      vine,
      bloom,
      bramble,
      cane,
      berry,
      rot,
      cluster,
      bug,
    };
  });
}
export type Layout = ReturnType<typeof buildLayout>;
export type RowLay = Layout[number];

// the barn pile: pumpkins stacked either side of the barn door, as many as the barn holds (scaled to its capacity)
export const PILE_AT = (() => {
  const R = rng(777),
    out: {
      x: number;
      z: number;
      y: number;
      ry: number;
      c: number;
      u: number;
    }[] = [];
  for (let i = 0; i < PILE; i++) {
    const side = i % 2 ? 1 : -1,
      k = i >> 1,
      layer = k < 6 ? 0 : 1;
    out.push({
      x:
        PLACES.barn.x +
        side * (1.75 + (k % 3) * 0.42 + (layer ? 0.21 : 0)) +
        R.rr(-0.05, 0.05),
      z: -10.55 + Math.floor((k % 6) / 3) * -0.42 + R.rr(-0.06, 0.06),
      y: layer * 0.3,
      ry: R.rand() * 6,
      c: R.rand(),
      u: R.rand(),
    });
  }
  return out;
})();
