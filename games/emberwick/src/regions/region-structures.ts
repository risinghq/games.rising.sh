import { PI, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { box, pumpkin } from "../core/geometry/primitives.js";
import { BARROWS, natH } from "../core/terrain/natural-height.js";
import { addPad } from "../core/terrain/pads.js";
import { MET, WOOD, candle } from "../props/context.js";
import { bed, bench, chair, dresser, table } from "../props/furniture.js";
import { mug, plate } from "../props/tableware.js";
import { barrel, crate, rug, sack } from "../props/interior-fixtures.js";
import { lanternHang } from "../props/lights-plants.js";
import { hayBale } from "../props/specialty-fixtures.js";
import { cart, jackOLantern, woodpile } from "../props/outdoor.js";
import { buildRect } from "../build/rectangular/plan.js";
import { SITES, addRegionPaths } from "./region-types-paths.js";
import { V, dr, wn } from "../village/state.js";
import { fireplace, hangingHerbs } from "../village/room-props.js";

// ---- buildings that claim level ground (before the bake) -------------------------------------------
export function buildRegionStructures() {
  addRegionPaths();
  V.farm = buildRect({
    id: "farm",
    name: "Wil's Farmhouse",
    sub: "Southfields",
    x: 30,
    z: 99,
    rot: 180,
    w: 9,
    d: 7,
    levels: [0.2],
    wallTop: 3.1,
    floorNames: ["Farmhouse"],
    mapColor: 0xc4a052,
    style: {
      ext: 0xe8dcc0,
      extPat: PAT.PLASTER,
      int: 0xdccfb2,
      intPat: PAT.PLASTER,
      timber: 0x5a3d26,
      plinth: { h: 0.6, c: 0x8b857a },
      trim: 0x5a3d26,
    },
    open: {
      S: [
        [0, dr(1.6, 1.1, { color: 0x4a5a2a })],
        [0, wn(-2.2, { shutters: 0x4a5a2a, flowers: true })],
      ],
      N: [[0, wn(0.5)]],
      E: [[0, wn(0, { w: 0.9 })]],
      W: [[0, wn(0.8, { w: 0.9 })]],
    },
    roof: {
      type: "thatch",
      axis: "x",
      pitch: 46,
      oh: 0.7,
      c: 0xc4a052,
      pat: PAT.THATCH,
      timber: 0x5a3d26,
    },
    chimneys: [{ x: -3.6, z: 0.2, from: 2.6, top: 6.9, w: 0.8, d: 1.0 }],
    furnish: (b) => {
      SITES.farmHearth = b.localY(-3.25, b.levels[0]!, 0.3);
      fireplace(-3.25, 0.3, PI / 2, {
        w: 1.8,
        d: 0.8,
        ch: 2.9,
        int: 8,
        pot: true,
        kf: "hearth_farm",
        lit: false,
        label: "Wil's hearth",
      });
      rug(-1.6, 0.4, PI / 2, 2.0, 1.4, 0x7a4a2a);
      table(1.0, 0.6, 0, 1.4, 0.8);
      chair(1.0, 1.25, PI);
      chair(1.0, -0.05, 0);
      chair(1.95, 0.6, -PI / 2);
      plate(0.7, 0.79, 0.5, "bread");
      mug(1.3, 0.79, 0.7);
      candle(1.2, 0.79, 0.4, { light: true });
      bed(2.9, -2.2, PI / 2, { len: 1.9, blanket: 0x6a7a3a });
      dresser(-0.4, -2.95, 0);
      hangingHerbs(0.2, 2.85, -0.6, 5);
      barrel(3.6, 2.6, { top: "apples" });
      sack(3.0, 2.8);
      sack(3.6, 1.9, 1.2);
      for (let i = 0; i < 3; i++)
        pumpkin(-1.6 + i * 0.5, 0, 2.7, rnd(0.16, 0.24));
    },
    exterior: () => {
      bench(-2.4, 4.4, 0, 1.4);
      barrel(4.2, 4.2);
      crate(3.6, 4.5, 0.3, 0.5);
      woodpile(-5.6, -1.0, PI / 2);
      jackOLantern(0.2, 4.3, 0.24, 0.2);
    },
  });
  V.barn = buildRect({
    id: "barn",
    name: "The Old Barn",
    sub: "Southfields",
    x: 44,
    z: 102,
    rot: 180,
    w: 10,
    d: 8,
    t: 0.25,
    openAir: true,
    levels: [0.12],
    wallTop: 4.0,
    floorNames: ["Barn"],
    mapColor: 0x8a3a2a,
    style: {
      ext: 0x8a3a2a,
      extPat: PAT.PLANK,
      int: 0x7a5a3a,
      intPat: PAT.PLANK,
      trim: 0x4a2a1a,
      sill: 0x6a4a2a,
    },
    floorC: 0x8a7a5a,
    floorPat: PAT.STRAW,
    open: {
      S: [[0, { type: "open", x: 0, w: 3.6, b: 0, h: 3.2 }]],
      E: [[0, wn(1.5, { w: 0.8, b: 1.8, h: 0.8 })]],
      W: [[0, wn(-1.5, { w: 0.8, b: 1.8, h: 0.8 })]],
    },
    roof: {
      type: "gable",
      axis: "x",
      pitch: 44,
      oh: 0.5,
      c: 0x5a4a3a,
      pat: PAT.SLATE,
      gableColor: 0x8a3a2a,
      gablePat: PAT.PLANK,
    },
    onWall: (_b, k) => {
      if (k === "S") {
        for (const px of [-1.85, 1.85]) {
          box(px, 0, 0, 0.22, 3.3, 0.3, 0x4a2a1a, PAT.PLANK);
        }
        box(0, 3.2, 0.1, 4.0, 0.2, 0.3, 0x4a2a1a, PAT.PLANK);
      }
    },
    furnish: (b) => {
      for (const [x, z, r] of [
        [-3.6, -2.6, 0],
        [-3.6, -1.4, 0],
        [-2.5, -2.6, 0.1],
        [-3.6, -2.0, 0, 0.5],
      ] as const)
        hayBale(x, z, r, 0);
      hayBale(-3.0, -2.0, PI / 2, 0.5);
      hayBale(-3.1, -2.6, 0.05, 1.0);
      hayBale(3.6, -2.8, 0);
      hayBale(3.6, -1.7, 0.05);
      hayBale(3.5, -2.2, PI / 2, 0.5);
      SITES.stash = b.localY(3.5, b.levels[0]!, -0.6); // where the twins hid Wil's pumpkins
      cart(0.6, -1.4, 0.2);
      barrel(-4.2, 3.0);
      barrel(-3.6, 3.3, { h: 0.7, r: 0.26 });
      box(4.4, 1.1, 1.5, 0.06, 0.06, 2.4, WOOD.dark);
      for (let i = 0; i < 4; i++)
        box(4.38, 0.6, 0.6 + i * 0.6, 0.05, 1.0, 0.04, MET.iron, PAT.METAL, {
          rz: 0.1,
        });
      lanternHang(0, 3.1, 0, { night: 0, int: 3, range: 7, chain: 0.6 });
    },
  });
  // the north watch: a log platform on the cave road
  {
    const x = 12,
      z = -38;
    addPad({
      x,
      z,
      hx: 2.6,
      hz: 2.6,
      m: 1.2,
      f: 3,
      y: Math.round(natH(x, z) * 10) / 10,
    });
    SITES.watch = { x, z };
  }
  // the founders' barrow: its entrance is cut into the mound's eastern flank
  {
    const [mx, mz] = BARROWS[0]!;
    SITES.barrowMound = { x: mx, z: mz };
    const dx = mx + 8.4,
      dz = mz,
      y = Math.round(natH(dx + 2.5, dz) * 10) / 10;
    SITES.barrowDoor = { x: dx, z: dz, y };
    addPad({ x: dx + 2.4, z: dz, hx: 2.4, hz: 2.4, m: 0.8, f: 3, y });
    addPad({
      x: dx - 1.2,
      z: dz,
      hx: 2.0,
      hz: 1.35,
      m: 0.1,
      f: 0.9,
      y: y - 0.05,
    });
  }
  // the crossroads shrine and the south gate stand on their own little terraces
  addPad({
    x: 12.5,
    z: 132,
    hx: 1.6,
    hz: 1.6,
    m: 1,
    f: 3,
    y: Math.round(natH(12.5, 132) * 10) / 10,
  });
}
