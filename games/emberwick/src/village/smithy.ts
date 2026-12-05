import { PI, R, pick, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, sph, torus } from "../core/geometry/primitives.js";
import { colBox } from "../core/physics.js";
import { MET, WOOD, candle, gy } from "../props/context.js";
import { table } from "../props/furniture.js";
import { barrel, counter, crate } from "../props/interior_fixtures.js";
import { lanternHang, wallLantern } from "../props/lights_plants.js";
import {
  anvil,
  armorStand,
  grindstone,
  weaponRack,
} from "../props/specialty_fixtures.js";
import { woodpile } from "../props/outdoor.js";
import { buildRect } from "../build/rectangular/plan.js";
import { kfire } from "../reg_b/region-types-paths.js";
import { V, dr, wn } from "./state.js";

export function buildSmithy() {
  // ======================= HILDA'S FORGE (smithy, open workshop) ===========
  V.smithy = buildRect({
    id: "smithy",
    name: "Hilda's Forge",
    sub: "Smithy",
    x: 22,
    z: -6,
    rot: 0,
    w: 12,
    d: 9,
    t: 0.35,
    openAir: true,
    levels: [0.15],
    wallTop: 3.9,
    floorNames: ["Workshop"],
    mapColor: 0x535a66,
    style: {
      ext: 0x9a9184,
      extPat: PAT.STONE,
      int: 0x8c8478,
      intPat: PAT.STONE,
      trim: WOOD.dark,
      sill: 0x6a6258,
    },
    floorC: 0x6a6258,
    floorPat: PAT.COBBLE,
    open: {
      S: [
        [0, dr(-3.0, 1.2, { color: 0x4a2a1a })],
        [0, wn(-5.0, { w: 0.8 })],
        [0, { type: "open", x: 3.1, w: 5.8, b: 0, h: 3.0 }],
      ],
      E: [[0, { type: "open", x: 0, w: 8.3, b: 0, h: 3.0 }]],
      W: [[0, wn(0.5, { w: 0.9 })]],
      N: [[0, wn(-3.0, { w: 0.9 })]],
    },
    parts: [
      {
        f: 0,
        a: [0, -4.15],
        b: [0, 4.15],
        ops: [{ d: 6.0, w: 1.1 }],
        c: 0x8c8478,
        pat: PAT.STONE,
      },
    ],
    roof: {
      type: "gable",
      axis: "x",
      pitch: 30,
      oh: 0.5,
      c: 0x535a66,
      pat: PAT.SLATE,
      gableColor: 0x9a9184,
      gablePat: PAT.STONE,
    },
    chimneys: [
      { x: 3.4, z: -3.5, from: 2.6, top: 7.6, w: 1.1, d: 1.0, c: 0x7a7268 },
    ],
    onWall: (b, k, f) => {
      if (k === "S") {
        for (const px of [3.1, 5.82]) {
          box(px, 0, 0, 0.32, 3.15, 0.32, WOOD.dark, PAT.BARK);
          colBox(px, 0, 0.32, 0.32, 0, 3.2);
        }
        box(3.1, 3.0, 0.2, 5.8, 0.22, 0.12, WOOD.dark, PAT.PLANK);
        wallLantern(-3.0, 2.45, 0.17, 0, { int: 5 });
        B.push(1.2, 2.2, 0.2, 0);
        box(0, 0, 0.06, 0.06, 0.06, 0.6, MET.iron);
        box(0, -0.75, 0.42, 0.7, 0.55, 0.06, WOOD.dark, PAT.PLANK);
        box(0, -0.6, 0.46, 0.4, 0.12, 0.03, MET.iron, PAT.METAL);
        box(0, -0.5, 0.46, 0.14, 0.1, 0.03, MET.iron, PAT.METAL);
        B.pop();
      }
      if (k === "E") {
        box(0, 0, 0, 0.32, 3.15, 0.32, WOOD.dark, PAT.BARK);
        colBox(0, 0, 0.32, 0.32, 0, 3.2);
        box(0, 3.0, 0.2, 8.6, 0.22, 0.12, WOOD.dark, PAT.PLANK);
      }
    },
    furnish: (b, f) => {
      // forge
      B.push(3.4, 0, -3.45, 0);
      box(0, 0, 0, 2.4, 0.95, 1.1, 0x7a7268, PAT.STONE, { ao: 0.2 });
      box(0, 0.95, 0.05, 1.7, 0.06, 0.8, 0xff6a1a, 0, { em: 2.6, occ: 0 });
      for (let i = 0; i < 14; i++)
        sph(
          rnd(-0.75, 0.75),
          1.0,
          rnd(-0.3, 0.35),
          rnd(0.06, 0.1),
          pick([0x2a2420, 0xff8a2a, 0x3a3028]),
          0,
          { det: 0, em: R() < 0.4 ? 2.5 : 0 },
        );
      cyl(0, 1.75, -0.05, 0.42, 1.3, 0.9, 4, 0x6a625a, PAT.STONE, {
        r0: PI / 4,
        sz: 0.65,
      });
      box(0, 2.65, -0.1, 0.9, 1.3, 0.8, 0x6a625a, PAT.STONE);
      colBox(0, 0, 2.5, 1.2, 0, 2);
      B.pop();
      {
        const p = B.wp(3.4, 1.0, -3.4);
        kfire("forge", "forge", p.x, p.y, p.z, {
          s: 1.0,
          lit: true,
          b,
          f: 0,
          int: 14,
          range: 9,
          label: "Hilda's forge",
        });
      }
      // bellows
      B.push(1.75, 0.55, -3.6, 0);
      box(0, 0, 0, 0.7, 0.18, 0.5, 0x5a3a24, PAT.NOISE, { rz: 0.15 });
      box(0.45, 0.05, 0, 0.3, 0.05, 0.1, MET.iron);
      B.pop();
      box(1.75, 0, -3.6, 0.1, 0.55, 0.1, WOOD.dark);
      anvil(3.2, -0.9, 0);
      B.push(5.0, 0, -1.6, PI / 2);
      box(0, 0, 0, 1.4, 0.6, 0.6, WOOD.dark, PAT.PLANK);
      box(0, 0.6, 0, 1.25, 0.02, 0.45, 0x2a4a5a, 0, { occ: 0 });
      colBox(0, 0, 1.4, 0.6, 0, 0.7);
      B.pop();
      grindstone(1.4, 2.6, 0);
      for (let i = 0; i < 18; i++)
        sph(
          5.0 + rnd(-0.5, 0.5),
          rnd(0, 0.35),
          -3.5 + rnd(-0.4, 0.4),
          rnd(0.1, 0.18),
          0x24201c,
          0,
          { det: 0 },
        );
      // tool wall
      box(1.4, 1.2, -4.1, 1.2, 0.9, 0.05, WOOD.mid, PAT.PLANK);
      for (let i = 0; i < 4; i++) {
        box(1.0 + i * 0.27, 1.35, -4.04, 0.04, 0.55, 0.04, WOOD.dark);
        box(1.0 + i * 0.27, 1.85, -4.04, 0.16, 0.08, 0.08, MET.iron, PAT.METAL);
      }
      for (let i = 0; i < 5; i++)
        torus(
          4.6 + (i % 3) * 0.3,
          1.5 + Math.floor(i / 3) * 0.3,
          -4.12,
          0.1,
          0.02,
          4,
          10,
          MET.iron,
          PAT.METAL,
          { arc: PI * 1.4 },
        );
      barrel(5.2, 1.4);
      for (let i = 0; i < 3; i++)
        box(
          5.1 + i * 0.1 - 0.1,
          0.8,
          1.4 + (i - 1) * 0.08,
          0.04,
          0.8,
          0.02,
          MET.steel,
          PAT.METAL,
          { rz: (i - 1) * 0.15 },
        );
      // shop half
      weaponRack(-5.4, -0.6, PI / 2);
      armorStand(-1.0, -3.4, -PI / 4);
      armorStand(-4.5, -3.4, PI / 4);
      counter(-2.8, -1.2, 0, 2.2, { c: WOOD.mid });
      table(-2.9, 1.9, 0, 1.4, 0.8);
      for (let i = 0; i < 3; i++)
        box(
          -3.3 + i * 0.4,
          0.79,
          1.85,
          0.06,
          0.02,
          0.45,
          MET.steel,
          PAT.METAL,
          { ry: 0.2 },
        );
      ball(-2.5, 0.92, 2.0, 0.14, MET.steel, PAT.METAL, { sy: 0.9 });
      for (let i = 0; i < 3; i++) {
        B.push(-4.6 + i * 1.3, 1.7, -4.1, 0);
        cyl(
          0,
          0,
          0,
          0.36,
          0.36,
          0.06,
          10,
          pick([0x7a2a2a, 0x2a4a7a, 0x4a6a2a]),
          PAT.NOISE,
          { rx: PI / 2 },
        );
        sph(0, 0, 0.07, 0.1, MET.gold, PAT.METAL, { det: 0, sz: 0.4 });
        B.pop();
      }
      barrel(-0.6, 3.6);
      candle(-2.2, 1.05, -1.2, { light: true, int: 1.6 });
      lanternHang(-2.9, 2.7, 0.5, { night: 0, int: 4, range: 7, chain: 0.5 });
    },
    exterior: (b) => {
      woodpile(7.6, -2.5, PI / 2);
      B.push(7.4, gy(7.4, 2.6), 2.6, 0);
      box(0, 0, 0, 1.8, 0.55, 0.7, WOOD.dark, PAT.PLANK);
      box(0, 0.55, 0, 1.6, 0.02, 0.5, 0x2a4a5a, 0);
      colBox(0, 0, 1.8, 0.7, 0, 0.6);
      B.pop();
      barrel(-6.6, 5.0);
      crate(-5.8, 5.2, 0.3, 0.55);
    },
  });
}
