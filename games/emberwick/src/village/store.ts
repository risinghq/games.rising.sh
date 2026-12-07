import { PI, pick } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { box, cyl, pumpkin } from "../core/geometry/primitives.js";
import { MET, WOOD, candle } from "../props/context.js";
import {
  armchair,
  bed,
  bench,
  bookshelf,
  chair,
  nightstand,
  table,
  wardrobe,
} from "../props/furniture.js";
import { plate, potion } from "../props/tableware.js";
import {
  barrel,
  chest,
  counter,
  crate,
  painting,
  rug,
  sack,
} from "../props/interior-fixtures.js";
import { lanternHang, wallLantern } from "../props/lights-plants.js";
import { hayBale } from "../props/specialty-fixtures.js";
import { buildRect } from "../build/rectangular/plan.js";
import { V, dr, wn } from "./state.js";
import { hangingHerbs, shelfUnit } from "./room-props.js";

export function buildStore() {
  // ======================= TOBIAS & DAUGHTERS (store, 2 floors) ===========
  V.store = buildRect({
    id: "store",
    name: "Tobias & Daughters",
    sub: "Provisioner",
    x: -22,
    z: -3,
    rot: 0,
    w: 10,
    d: 9,
    levels: [0.2, 3.3],
    wallTop: 6.0,
    floorNames: ["Shop floor", "Family rooms"],
    mapColor: 0x5b6272,
    style: {
      ext: 0xb9ae99,
      extPat: PAT.STONE,
      int: 0xd8cdb4,
      intPat: PAT.PLASTER,
      trim: WOOD.dark,
      wainscot: 0x5a3e2a,
      sill: 0x8a7a62,
    },
    styleUp: {
      ext: 0xdfe3d6,
      extPat: PAT.PLASTER,
      int: 0xe6dcc4,
      intPat: PAT.PLASTER,
      timber: 0x3e2c1e,
      trim: 0x3e2c1e,
    },
    open: {
      E: [
        [0, dr(1.0, 1.25, { color: 0x2f4a5a })],
        [
          0,
          wn(-2.6, {
            w: 1.8,
            h: 1.4,
            b: 0.8,
            shutters: 0x6a3a2a,
            flowers: true,
          }),
        ],
        [1, wn(-2.4, { w: 0.9 })],
        [1, wn(2.0, { w: 0.9, flowers: true })],
      ],
      S: [
        [0, wn(-3.6, { w: 0.9 })],
        [0, wn(3.6, { w: 0.9 })],
        [1, wn(-3.0, { w: 0.9 })],
        [1, wn(3.0, { w: 0.9 })],
      ],
      N: [
        [0, wn(-1.5)],
        [1, wn(-2.6, { w: 0.9 })],
        [1, wn(2.4, { w: 0.9 })],
      ],
      W: [
        [0, wn(0)],
        [1, wn(-1.5, { w: 0.9 })],
      ],
    },
    stairs: [
      {
        from: 0,
        x: 0,
        z: 3.6,
        ry: -PI / 2,
        w: 1.1,
        len: 4.2,
        open: "L",
        hx: 0,
        hz: 3.6,
        hw: 4.2,
        hl: 1.4,
        rails: [
          [2.1, 2.88, -1.95, 2.88],
          [2.1, 2.88, 2.1, 4.2],
        ],
      },
    ],
    parts: [
      {
        f: 1,
        a: [-4.7, 1.2],
        b: [4.7, 1.2],
        ops: [
          { d: 2.4, w: 0.95 },
          { d: 6.9, w: 0.95 },
        ],
      },
      { f: 1, a: [0.5, 1.12], b: [0.5, -4.2] },
    ],
    roof: { type: "hip", pitch: 33, oh: 0.55, c: 0x5b6272, pat: PAT.SLATE },
    chimneys: [
      { x: -3.5, z: -3.4, from: 5.4, top: 8.8, w: 0.8, d: 0.8, c: 0x9a8a78 },
    ],
    onWall: (_b, k, f) => {
      if (k === "E" && f === 0) {
        wallLantern(-0.35, 2.0, 0.15, 0, { int: 5 });
        box(-2.6, 2.75, 0.32, 2.4, 0.06, 0.5, 0x7a3a2a, PAT.STRIPE, {
          rx: -0.35,
        });
        box(1.0, 2.65, 0.2, 1.8, 0.4, 0.06, WOOD.dark, PAT.PLANK);
        box(1.0, 2.7, 0.24, 1.6, 0.3, 0.02, 0xd8c48a, PAT.NOISE);
      }
    },
    furnish: (_b, f) => {
      if (f === 0) {
        counter(2.3, -1.4, PI / 2, 3.0, { c: WOOD.mid });
        box(2.3, 1.05, -2.3, 0.4, 0.03, 0.3, MET.brass, PAT.METAL);
        cyl(2.3, 1.08, -2.3, 0.02, 0.02, 0.3, 5, MET.brass);
        candle(2.25, 1.05, -0.4, { light: true, int: 1.8 });
        box(2.3, 1.05, -1.2, 0.36, 0.06, 0.26, 0x5a2a1a, PAT.NOISE);
        shelfUnit(-3.0, -3.95, 0, 2.6);
        shelfUnit(0.2, -3.95, 0, 2.4);
        shelfUnit(-4.45, -0.6, PI / 2, 2.2);
        table(-1.4, 0.4, 0, 1.6, 0.9);
        for (let i = 0; i < 5; i++)
          potion(
            -2.0 + i * 0.3,
            0.79,
            0.2 + (i % 2) * 0.25,
            pick([0xd83a5a, 0x3a8ad8, 0x5ad86a, 0xd8b03a, 0x9a4ad8]),
          );
        lanternHang(-0.9, 0.78, 0.55, {
          int: 2,
          range: 4,
          night: 0,
          chain: 0.02,
        });
        barrel(4.0, 3.25, { top: "apples" });
        barrel(4.15, 2.45, { top: "apples", h: 0.8 });
        crate(4.1, -3.65, 0.2, 0.6, { fill: "cabbage" });
        sack(3.4, -3.8);
        sack(3.6, -3.1, 1.2);
        sack(-3.8, 3.55);
        sack(-4.25, 2.95, 1.0, 0xb8a47a);
        crate(-3.1, 3.65, 0.1, 0.55);
        hangingHerbs(-1.4, 3.05, -1.2, 6);
        hangingHerbs(1.0, 3.05, 1.6, 4);
        lanternHang(0.0, 2.55, -1.0, {
          night: 0,
          int: 4,
          range: 7,
          chain: 0.4,
        });
        rug(3.6, 1.0, 0, 1.4, 1.0, 0x5a3a2a);
      } else {
        wallLantern(-0.6, 1.75, 1.28, 0, { night: 0, int: 3, range: 6 });
        bed(-3.0, -3.15, 0, { blanket: 0x5a3a7a });
        nightstand(-1.75, -3.95, 0, { light: true });
        wardrobe(-0.45, -3.9, 0, { w: 1.0 });
        chest(-3.0, -1.35, 0, WOOD.mid);
        rug(-2.1, -1.0, 0, 2.2, 1.5, 0x2e5a5a);
        table(2.7, -1.7, 0, 1.2, 0.8);
        chair(2.7, -2.4, 0);
        chair(2.7, -1.0, PI);
        candle(2.9, 0.78, -1.7, { light: true });
        plate(2.5, 0.78, -1.7, "apple");
        bookshelf(4.42, -2.6, -PI / 2, { w: 1.2, h: 1.9 });
        armchair(1.3, -3.4, PI / 4, 0x4a6a3a);
        rug(2.6, -2.0, 0, 2.4, 1.8, 0x6a3a2a);
        painting(-3.0, 1.3, -4.15, 0, 0.8, 0.5, 0);
      }
    },
    exterior: () => {
      barrel(6.2, -4.6);
      crate(6.1, -3.7, 0.2, 0.6);
      crate(6.2, -3.7, 0.5, 0.45, { y: 0.6, nocol: true });
      bench(5.8, 3.4, -PI / 2, 1.6);
      sack(6.0, 2.2);
      hayBale(-6.6, 3.0, 1.2);
      pumpkin(-6.2, 0, 3.5, 0.2);
    },
  });
}
