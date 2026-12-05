import { PI, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, lathe } from "../core/geometry/primitives.js";
import { colBox } from "../core/physics.js";
import { MET, WOOD, candle, fire, gy } from "../props/context.js";
import { bench, table } from "../props/furniture.js";
import { plate } from "../props/tableware.js";
import { barrel, counter, crate, sack } from "../props/interior_fixtures.js";
import { lanternHang, plantPot, wallLantern } from "../props/lights_plants.js";
import { jackOLantern } from "../props/outdoor.js";
import { buildRect } from "../build/rectangular/plan.js";
import { V, dr, wn } from "./state.js";
import { loaf, shelfUnit } from "./room_props.js";

export function buildBakery() {
  // ======================= THE WARM LOAF (bakery) =========================
  V.bakery = buildRect({
    id: "bakery",
    name: "The Warm Loaf",
    sub: "Bakery",
    x: 16,
    z: 19.5,
    rot: 180,
    w: 9,
    d: 7,
    levels: [0.2],
    wallTop: 3.6,
    floorNames: ["Bakehouse"],
    mapColor: 0xa2462f,
    style: {
      ext: 0xead6b6,
      extPat: PAT.PLASTER,
      int: 0xe6d5b8,
      intPat: PAT.PLASTER,
      timber: 0x5a3a24,
      plinth: { h: 0.9, c: 0x9c4a34, pat: PAT.BRICK },
      trim: 0x5a3a24,
    },
    floorC: 0xa8896a,
    floorPat: PAT.BRICK,
    open: {
      S: [
        [0, dr(1.2, 1.2, { color: 0x3a5a3a })],
        [
          0,
          wn(-2.4, {
            w: 1.8,
            h: 1.3,
            b: 0.85,
            shutters: 0x3a5a3a,
            flowers: true,
          }),
        ],
        [0, wn(3.3, { w: 0.8, shutters: 0x3a5a3a })],
      ],
      N: [[0, wn(1.0)]],
      E: [[0, wn(0, { w: 0.9 })]],
      W: [[0, wn(1.5, { w: 0.8 })]],
    },
    roof: {
      type: "gable",
      axis: "x",
      pitch: 36,
      oh: 0.55,
      c: 0xa2462f,
      pat: PAT.TILE,
      timber: 0x5a3a24,
    },
    chimneys: [
      {
        x: -3.0,
        z: -2.4,
        from: 2.4,
        top: 7.0,
        w: 0.9,
        d: 0.9,
        c: 0x9c4a34,
        pat: PAT.BRICK,
      },
    ],
    onWall: (b, k) => {
      if (k === "S") {
        wallLantern(0.3, 2.1, 0.15, 0, { int: 5 });
        B.push(2.5, 2.7, 0.15, 0);
        box(0, 0, 0.3, 0.06, 0.06, 0.6, MET.iron);
        box(0, -0.55, 0.55, 0.06, 0.5, 0.8, WOOD.dark, PAT.PLANK);
        ball(0, -0.3, 0.55, 0.14, 0xc68a44, PAT.NOISE, {
          sz: 2.2,
          sx: 0.8,
          sy: 0.9,
        });
        B.pop();
      }
    },
    furnish: (b, f) => {
      B.push(-3.0, 0, -2.3, 0);
      box(0, 0, 0, 2.0, 0.9, 1.6, 0x9c4a34, PAT.BRICK);
      ball(0, 0.9, -0.05, 0.85, 0x9c4a34, PAT.BRICK, {
        sy: 0.75,
        ws: 12,
        hs: 8,
      });
      box(0, 0.9, 0.62, 0.7, 0.55, 0.3, 0x1d1510, 0);
      fire(0, 0.9, 0.35, 0.6, {
        int: 7,
        range: 7,
        kf: "oven",
        lit: false,
        label: "Mira's oven",
      });
      box(0, 1.5, -0.3, 0.6, 1.6, 0.6, 0x9c4a34, PAT.BRICK);
      colBox(0, 0, 2.0, 1.7, 0, 2);
      B.pop();
      table(0.6, -1.9, 0, 2.3, 0.95, { c: WOOD.light });
      box(0.6, 0.79, -1.9, 1.4, 0.005, 0.7, 0xf4efe6, 0);
      for (let i = 0; i < 5; i++)
        ball(
          0.0 + i * 0.3,
          0.84,
          -1.8 + (i % 2) * 0.2,
          0.08,
          0xf0e2c4,
          PAT.NOISE,
          { sy: 0.7 },
        );
      cyl(1.4, 0.84, -2.1, 0.035, 0.035, 0.5, 6, WOOD.pale, 0, { rz: PI / 2 });
      counter(-2.2, 1.6, 0, 2.6, { c: WOOD.mid });
      for (let i = 0; i < 5; i++) loaf(-3.2 + i * 0.5, 1.05, 1.55);
      plate(-1.4, 1.05, 1.7, "pie");
      plate(-2.9, 1.05, 1.75, "pie");
      shelfUnit(-4.0, -0.2, PI / 2, 2.0, 1.9, "bread");
      sack(3.6, -2.6, 0.2, 0xe8e0c8);
      sack(3.0, -2.8, 1.0, 0xe8e0c8);
      sack(3.7, -1.9, 2.0, 0xd8d0b8);
      barrel(3.7, 2.5, { h: 0.8 });
      crate(3.6, 1.6, 0.2, 0.5);
      lanternHang(0.5, 2.6, 0.4, { night: 0, int: 4, range: 7, chain: 0.4 });
      candle(-1.2, 1.05, 1.5, { light: true, int: 1.4 });
    },
    exterior: (b) => {
      bench(-1.6, 4.4, 0, 1.6);
      B.push(-1.0, 0.48 + gy(-1.0, 4.4), 4.4, 0);
      lathe(
        0,
        0,
        0,
        [
          [0.001, 0],
          [0.18, 0],
          [0.24, 0.18],
          [0.001, 0.18],
        ],
        9,
        0xa8844e,
        PAT.STRAW,
      );
      for (let i = 0; i < 3; i++)
        loaf(rnd(-0.1, 0.1), 0.15, rnd(-0.1, 0.1), 0.7);
      B.pop();
      plantPot(2.0, 4.0);
      jackOLantern(-3.5, 4.1, 0.25, 0.3);
    },
  });
}
