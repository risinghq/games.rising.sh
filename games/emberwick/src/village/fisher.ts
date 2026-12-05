import { PI } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, lathe } from "../core/geometry/primitives.js";
import { colBox } from "../core/physics.js";
import { MET, WOOD, candle, gy, light } from "../props/context.js";
import { bed, chair, table } from "../props/furniture.js";
import { plate } from "../props/tableware.js";
import { barrel, crate } from "../props/interior_fixtures.js";
import { buildRect } from "../build/rectangular/plan.js";
import { V, dr, wn } from "./state.js";

export function buildFisher() {
  // ======================= FISHER'S COTTAGE ==============================
  V.fisher = buildRect({
    id: "fisher",
    name: "Fisher's Cottage",
    sub: "Home of Ned & his nets",
    x: 34,
    z: 25,
    rot: -90,
    w: 7,
    d: 6,
    levels: [0.2],
    wallTop: 2.9,
    floorNames: ["Cottage"],
    mapColor: 0xb39150,
    style: {
      ext: 0xd8d0bc,
      extPat: PAT.PLASTER,
      int: 0xb89a74,
      intPat: PAT.PLANK,
      timber: 0x4a3626,
      plinth: { h: 0.5, c: 0x8b857a },
      trim: 0x4a3626,
    },
    open: {
      S: [
        [0, dr(0.8, 1.1, { color: 0x2a4a6a })],
        [0, wn(-1.8, { shutters: 0x2a4a6a })],
      ],
      N: [[0, wn(0)]],
      E: [[0, wn(0, { w: 0.8 })]],
      W: [[0, wn(0.6, { w: 0.8 })]],
    },
    roof: {
      type: "thatch",
      axis: "x",
      pitch: 45,
      oh: 0.7,
      c: 0xb39150,
      pat: PAT.THATCH,
    },
    chimneys: [{ x: 2.9, z: -0.8, from: 2.4, top: 6.3, w: 0.7, d: 0.8 }],
    furnish: (b, f) => {
      B.push(2.75, 0, -0.8, -PI / 2);
      box(0, 0, 0, 0.8, 0.8, 0.8, MET.iron, PAT.METAL);
      box(0, 0.25, 0.41, 0.4, 0.3, 0.02, 0xff7a2a, 0, { em: 2.2 });
      box(0, 0.8, 0, 0.25, 2.1, 0.25, MET.iron, PAT.METAL);
      colBox(0, 0, 0.8, 0.8, 0, 1);
      B.pop();
      light(2.4, 0.6, -0.8, {
        color: 0xff8a3a,
        int: 5,
        range: 6,
        flick: 0.3,
        glow: 0.5,
      });
      bed(-2.3, -1.9, PI / 2, { len: 1.9, blanket: 0x2a4a6a });
      table(-0.4, 0.9, 0, 1.0, 0.7);
      chair(-0.4, 1.5, PI);
      candle(-0.3, 0.78, 0.8, { light: true });
      plate(-0.6, 0.78, 0.9, "bread");
      barrel(2.6, 2.2);
      barrel(2.0, 2.4, { h: 0.7, r: 0.26 });
      // drying rack with fish
      B.push(0.8, 0, -2.4, 0);
      for (const s of [-1, 1]) box(s * 0.7, 0, 0, 0.06, 1.7, 0.06, WOOD.mid);
      box(0, 1.6, 0, 1.5, 0.05, 0.05, WOOD.mid);
      for (let i = 0; i < 5; i++)
        ball(-0.5 + i * 0.25, 1.3, 0, 0.06, 0x8a9aa8, PAT.METAL, {
          sy: 3.2,
          sx: 0.6,
        });
      B.pop();
      box(-3.1, 0.8, 1.2, 0.04, 1.6, 1.6, 0x6a5a3a, PAT.LEAD, { uv: 1 });
      cyl(-3.1, 0, -0.2, 0.03, 0.03, 2.0, 5, WOOD.light, 0, { rz: 0.1 });
    },
    exterior: (b) => {
      // little rowboat on the shore
      B.push(5.8, 0.05 + gy(5.8, -4.5), -4.5, 0.3);
      lathe(
        0,
        0,
        0,
        [
          [0.001, -1.4],
          [0.35, -1.0],
          [0.55, 0],
          [0.4, 1.0],
          [0.001, 1.5],
        ],
        10,
        0x6a4a32,
        PAT.PLANK,
        { rx: PI / 2, sx: 1.0, sy: 1, sz: 0.45 },
      );
      B.pop();
      barrel(-4.2, 3.6);
      crate(-4.0, 2.8, 0.4, 0.5);
    },
  });
}
