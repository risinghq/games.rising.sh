import { DEG, PI, TAU, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, lathe, pumpkin } from "../core/geometry/primitives.js";
import { colBox, walkRect } from "../core/physics.js";
import { MET, candle, light } from "../props/context.js";
import { bench } from "../props/furniture.js";
import { banner, rug } from "../props/interior-fixtures.js";
import { chandelier, wallLantern } from "../props/lights-plants.js";
import { lectern, pew } from "../props/specialty-fixtures.js";
import { jackOLantern } from "../props/outdoor.js";
import { buildRect } from "../build/rectangular/plan.js";
import { kfire } from "../core/kfires.js";
import type { RegionOpening } from "./state.js";
import { V, dr, wn } from "./state.js";

export function buildChapel() {
  // ======================= CHAPEL OF THE HARVEST MOON ======================
  V.chapel = buildRect({
    id: "chapel",
    name: "Chapel of the Harvest Moon",
    sub: "Chapel",
    x: 26,
    z: -33,
    rot: 0,
    w: 9,
    d: 15,
    t: 0.4,
    levels: [0.3],
    wallTop: 6.2,
    floorNames: ["Nave"],
    mapColor: 0x56606e,
    style: {
      ext: 0xd4c5a5,
      extPat: PAT.STONE,
      int: 0xe4d8be,
      intPat: PAT.PLASTER,
      trim: 0x5a4632,
      sill: 0xb8aa8a,
    },
    floorC: 0xa89c86,
    floorPat: PAT.STONE,
    open: {
      S: [
        [0, dr(0, 1.7, { h: 3.0, color: 0x5a2a1a, openAng: 1.6 })],
        [0, wn(-2.75, { w: 0.7, h: 1.8, b: 1.8, glass: "stained" })],
        [0, wn(2.75, { w: 0.7, h: 1.8, b: 1.8, glass: "stained" })],
      ],
      E: [-4.5, -0.5, 3.5].map((z): [number, RegionOpening] => [
        0,
        wn(z, { w: 1.0, h: 2.9, b: 1.6, glass: "stained" }),
      ]),
      W: [-4.5, -0.5, 3.5].map((z): [number, RegionOpening] => [
        0,
        wn(z, { w: 1.0, h: 2.9, b: 1.6, glass: "stained" }),
      ]),
      N: [[0, wn(0, { w: 1.6, h: 2.2, b: 2.8, glass: "stained" })]],
    },
    roof: {
      type: "gable",
      axis: "z",
      pitch: 52,
      oh: 0.45,
      c: 0x56606e,
      pat: PAT.SLATE,
      gableColor: 0xd4c5a5,
      gablePat: PAT.STONE,
    },
    roofExtra: (b) => {
      const ridge = 6.2 + 4.5 * Math.tan(52 * DEG);
      B.push(0, ridge - 0.6, 5.6, 0);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          box(sx * 0.6, 0, sz * 0.6, 0.16, 1.9, 0.16, 0xd4c5a5, PAT.STONE);
      box(0, 0, 0, 1.5, 0.5, 1.5, 0xd4c5a5, PAT.STONE);
      box(0, 1.9, 0, 1.6, 0.16, 1.6, 0xc4b595, PAT.STONE);
      cyl(0, 2.06, 0, 0, 1.15, 1.6, 4, 0x56606e, PAT.SLATE, {
        r0: PI / 4,
        uv: 3,
      });
      cyl(0, 3.6, 0, 0.03, 0.03, 0.5, 4, MET.gold);
      box(0, 3.9, 0, 0.3, 0.05, 0.05, MET.gold);
      lathe(
        0,
        0.75,
        0,
        [
          [0.001, 1.0],
          [0.12, 0.98],
          [0.2, 0.7],
          [0.32, 0.2],
          [0.38, 0.0],
        ],
        12,
        MET.brass,
        PAT.METAL,
        { smooth: true },
      );
      B.pop();
      B.push(0, 6.2 + 2.1, 7.52, 0);
      cyl(0, 0, 0, 0.95, 0.95, 0.08, 18, 0x5a4632, PAT.STONE, { rx: PI / 2 });
      cyl(0, 0, 0.02, 0.8, 0.8, 0.08, 18, 0xffffff, PAT.STAINED, {
        rx: PI / 2,
        uv: 2,
        em: -1.6,
      });
      B.pop();
    },
    onWall: (b, k) => {
      if (k === "S") {
        wallLantern(-1.4, 2.6, 0.2, 0, { int: 5 });
        wallLantern(1.4, 2.6, 0.2, 0, { int: 5 });
      }
    },
    furnish: (b, f) => {
      box(0, 0, -6.1, 8.2, 0.3, 2.0, 0xc8bca4, PAT.STONE);
      walkRect(0, -6.1, 8.2, 2.0, 0.3);
      box(0, 0.3, -6.45, 2.1, 0.95, 0.85, 0xeae2d0, PAT.STONE);
      box(0, 1.25, -6.45, 2.3, 0.05, 0.95, 0xeae2d0, PAT.STONE);
      box(0, 0.6, -6.0, 0.7, 0.66, 0.02, 0x8a2a2a, PAT.NOISE);
      box(0, 1.3, -6.45, 0.5, 0.02, 1.0, 0xc9a043, PAT.NOISE);
      colBox(0, -6.45, 2.3, 0.95, 0.3, 1.5);
      for (const s of [-0.7, 0.7]) candle(s, 1.3, -6.5, { h: 0.3 });
      {
        const p = B.wp(0, 1.33, -6.4);
        kfire("chapel", "candle", p.x, p.y, p.z, {
          s: 0.7,
          lit: true,
          b,
          f: 0,
          int: 3,
          range: 6,
          label: "the altar candles",
        });
      }
      B.push(0, 3.5, -7.08, 0);
      cyl(0, 0, 0, 0.55, 0.55, 0.06, 16, MET.gold, PAT.METAL, { rx: PI / 2 });
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        box(
          Math.cos(a) * 0.8,
          Math.sin(a) * 0.8 - 0.12,
          0.03,
          0.08,
          0.32,
          0.04,
          MET.gold,
          PAT.METAL,
          { rz: a - PI / 2 },
        );
      }
      B.pop();
      for (const s of [-1, 1]) {
        B.push(s * 1.9, 0.3, -5.7, 0);
        cyl(0, 0, 0, 0.18, 0.22, 0.08, 8, MET.brass, PAT.METAL);
        cyl(0, 0.08, 0, 0.03, 0.04, 1.3, 6, MET.brass, PAT.METAL);
        box(0, 1.38, 0, 0.6, 0.03, 0.04, MET.brass, PAT.METAL);
        for (const k of [-0.28, 0, 0.28])
          candle(k, 1.4, 0, { holder: false, h: 0.22 });
        B.pop();
        light(s * 1.9, 2.0, -5.6, {
          color: 0xffba66,
          int: 3.2,
          range: 6,
          glow: 0.6,
        });
      }
      for (let i = 0; i < 5; i++) {
        const z = -3.3 + i * 1.6;
        pew(-2.15, z, PI, 2.8);
        pew(2.15, z, PI, 2.8);
      }
      rug(0, 0.6, 0, 1.3, 12.4, 0x8a2a2a);
      lectern(1.6, -4.5, 0.2);
      for (const z of [-2.5, 1.5]) {
        banner(-4.08, 2.4, z, PI / 2, 0.8, 1.8, 0x2a3a6a);
        banner(4.08, 2.4, z, -PI / 2, 0.8, 1.8, 0x6a2a2a);
      }
      chandelier(0, 4.4, -2.0, 0.8, 8, { chain: 1.6, int: 6 });
      chandelier(0, 4.4, 3.0, 0.8, 8, { chain: 1.6, int: 6 });
      // harvest offerings
      pumpkin(-1.6, 0.3, -5.3, 0.22);
      pumpkin(-1.15, 0.3, -5.25, 0.16, 0xe8a03a);
      pumpkin(1.4, 0.3, -5.3, 0.25, 0xc85a1a);
      for (const s of [-1, 1]) {
        B.push(s * 2.9, 0.3, -6.6, 0);
        cyl(0, 0, 0, 0.22, 0.18, 1.0, 9, 0xd8b65a, PAT.STRAW);
        cyl(0, 1.0, 0, 0.32, 0.22, 0.35, 9, 0xe0c060, PAT.STRAW);
        box(0, 0.5, 0, 0.47, 0.06, 0.47, 0x8a5a2a, 0);
        B.pop();
      }
      B.push(-0.9, 0, 6.4, 0);
      lathe(
        0,
        0,
        0,
        [
          [0.001, 0],
          [0.22, 0],
          [0.28, 0.25],
          [0.001, 0.25],
        ],
        10,
        0xa88a5a,
        PAT.STRAW,
      );
      for (let i = 0; i < 6; i++)
        ball(rnd(-0.15, 0.15), 0.27, rnd(-0.15, 0.15), 0.06, 0xc0302a, 0);
      B.pop();
    },
    exterior: (b) => {
      bench(-3.2, 9.3, 0, 1.8);
      bench(3.2, 9.3, 0, 1.8);
      jackOLantern(-1.4, 8.3, 0.24, 0.2);
      jackOLantern(1.4, 8.3, 0.22, -0.3);
    },
  });
}
