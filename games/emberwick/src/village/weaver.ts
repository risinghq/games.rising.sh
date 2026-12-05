import { PI, pick, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, sph, torus } from "../core/geometry/primitives.js";
import { colBox, colCirc } from "../core/physics.js";
import { WOOD, candle, gy } from "../props/context.js";
import {
  armchair,
  bed,
  bench,
  chair,
  dresser,
  table,
} from "../props/furniture.js";
import { mug, plate } from "../props/tableware.js";
import { rug } from "../props/interior_fixtures.js";
import { fence } from "../props/outdoor.js";
import { buildRect } from "../build/rectangular/plan.js";
import { V, dr, wn } from "./state.js";
import { fireplace, hangingHerbs } from "./room_props.js";

export function buildWeaver() {
  // ======================= WEAVER'S COTTAGE (thatch) ======================
  V.weaver = buildRect({
    id: "weaver",
    name: "Weaver's Cottage",
    sub: "Home of Old Bess",
    x: -20,
    z: 20,
    rot: 180,
    w: 8,
    d: 6.5,
    levels: [0.2],
    wallTop: 3.0,
    floorNames: ["Cottage"],
    mapColor: 0xc4a052,
    style: {
      ext: 0xebe1ca,
      extPat: PAT.PLASTER,
      int: 0xe2d6bc,
      intPat: PAT.PLASTER,
      timber: 0x5a3d26,
      plinth: { h: 0.55, c: 0x8b857a },
      trim: 0x5a3d26,
    },
    open: {
      S: [
        [0, dr(-1.0, 1.1, { color: 0x6a3a5a })],
        [0, wn(1.8, { shutters: 0x6a3a5a, flowers: true })],
        [0, wn(-3.0, { w: 0.8, shutters: 0x6a3a5a })],
      ],
      N: [[0, wn(0.8)]],
      E: [[0, wn(0, { w: 0.9 })]],
    },
    roof: {
      type: "thatch",
      axis: "x",
      pitch: 47,
      oh: 0.75,
      c: 0xc4a052,
      pat: PAT.THATCH,
      timber: 0x5a3d26,
    },
    chimneys: [{ x: -3.55, z: 0.3, from: 2.5, top: 6.9, w: 0.8, d: 1.0 }],
    furnish: (b, f) => {
      fireplace(-3.25, 0.3, PI / 2, {
        w: 1.8,
        d: 0.8,
        ch: 2.9,
        int: 8,
        pot: true,
        kf: "hearth_bess",
        label: "Bess's hearth",
      });
      rug(-1.6, 0.5, PI / 2, 2.0, 1.5, 0x6a3a5a);
      armchair(-1.75, 0.95, -PI / 2 + 0.35, 0x6a5a3a);
      bed(-1.0, -2.0, PI / 2, { len: 1.9, blanket: 0x8a4a6a });
      table(1.1, 0.7, 0, 1.1, 0.75);
      chair(1.1, 1.3, PI);
      chair(1.75, 0.7, -PI / 2);
      candle(1.2, 0.78, 0.6, { light: true });
      mug(0.85, 0.78, 0.8);
      dresser(3.4, -1.2, -PI / 2);
      for (let i = 0; i < 3; i++) plate(3.4, 0.89, -1.6 + i * 0.4);
      // loom
      B.push(2.0, 0, -2.4, 0);
      for (const s of [-1, 1]) {
        box(s * 0.7, 0, 0, 0.08, 1.7, 0.08, WOOD.mid);
        box(s * 0.7, 0, 0.6, 0.08, 1.0, 0.08, WOOD.mid);
        box(s * 0.7, 0.95, 0.3, 0.06, 0.06, 0.7, WOOD.mid);
      }
      box(0, 1.6, 0, 1.5, 0.08, 0.08, WOOD.mid);
      box(0, 0.85, 0.6, 1.5, 0.08, 0.08, WOOD.mid);
      box(0, 0.9, 0.3, 1.2, 0.02, 0.62, 0x8a3a5a, PAT.RUG, {
        uv: 2,
        rx: -0.85,
      });
      colBox(0, 0.3, 1.6, 0.8, 0, 1.7);
      B.pop();
      // spinning wheel
      B.push(2.6, 0, 1.7, 0.6);
      box(0, 0.3, 0, 0.7, 0.06, 0.25, WOOD.mid);
      for (const s of [-1, 1]) box(s * 0.3, 0, 0, 0.05, 0.32, 0.05, WOOD.mid);
      torus(0.1, 0.75, 0, 0.32, 0.025, 4, 16, WOOD.mid, 0, {});
      box(0.1, 0.3, 0, 0.04, 0.45, 0.04, WOOD.mid);
      colCirc(0, 0, 0.4, 0, 1.1);
      B.pop();
      for (let i = 0; i < 4; i++)
        ball(
          3.3,
          0.06 + i * 0.0,
          2.4 - i * 0.22,
          0.09,
          pick([0xc84a3a, 0x3a6ac8, 0xe8c84a, 0x6a3a8a]),
          PAT.NOISE,
        );
      hangingHerbs(0.4, 2.95, -0.3, 4);
    },
    exterior: (b) => {
      fence(
        [
          [-5.0, -4.6],
          [-5.0, -9.0],
          [5.0, -9.0],
          [5.0, -4.6],
          [2.0, -4.6],
        ],
        { c: 0x9a7a52 },
      );
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 6; i++)
          sph(
            -4.0 + i * 1.3,
            0.2 + gy(-4.0 + i * 1.3, -6.0 - r * 1.0),
            -6.0 - r * 1.0,
            0.24,
            vary(0x6a9a4a, 0.1),
            PAT.LEAF,
            { det: 1, jit: 0.2, sy: 0.7 },
          );
      bench(-2.6, 4.0, 0, 1.4);
    },
  });
}
