import { PI, R, TAU, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, lathe, sph } from "../core/geometry/primitives.js";
import { WATER_Y, colBox } from "../core/physics.js";
import { wFen } from "../core/terrain/natural_height.js";
import { inWorld, terrainH } from "../core/terrain/height_cache.js";
import { WOOD, candle } from "../props/context.js";
import { bed } from "../props/furniture.js";
import { wallShelf } from "../props/tableware.js";
import { rug } from "../props/interior_fixtures.js";
import { cauldron } from "../props/specialty_fixtures.js";
import { buildRect } from "../build/rectangular/plan.js";
import { OUT } from "../core/geometry/batches.js";
import { pathInfo } from "../world/ground.js";
import type { RegionPoint } from "../reg_a/vegetation-types.js";
import { plant } from "../reg_a/instancing.js";
import { SITES, WISPSPOTS } from "../reg_b/region-types-paths.js";
import { wayfirePillar } from "../reg_b/region-setpieces.js";
import { FAR_KEEP } from "../reg_b/southfields/far_placement.js";
import { boardwalk, lilyPads, wispStones } from "./fen-boardwalks.js";
import { mushrooms } from "../under/props/cave.js";
import { V, dr, wn } from "../village/state.js";
import { hangingHerbs } from "../village/room_props.js";

// ---- the Wisp Fen --------------------------------------------------------------------------------------------
export function buildFen() {
  B.ground = 0;
  // the walk out to Mother Hesk's island
  SITES.fenWalk = boardwalk(
    [
      [-75.5, 45],
      [-83, 55],
      [-92, 63],
      [-100, 71.5],
      [-106, 78.5],
      [-111, 84],
      [-114.6, 87.2],
    ],
    1.7,
  );
  // a spur south-east toward the cat's mere, broken where the planks rotted away
  SITES.catWalk = boardwalk(
    [
      [-100, 71.5],
      [-98, 84],
      [-95.5, 97],
      [-93.5, 106.6],
    ],
    1.4,
    { gaps: [[5, 6]] },
  );
  // Mother Hesk's hut on her island
  V.hesk = buildRect({
    id: "hesk",
    name: "Mother Hesk's",
    sub: "Wisp Fen",
    x: -118,
    z: 90.4,
    y: 0.36,
    rot: 135,
    w: 5.4,
    d: 4.4,
    noPad: true,
    foundDepth: 1.2,
    levels: [0.2],
    wallTop: 2.65,
    floorNames: ["Hut"],
    mapColor: 0x5a6a3a,
    style: {
      ext: 0x9aa070,
      extPat: PAT.PLASTER,
      int: 0x8a8a62,
      intPat: PAT.PLASTER,
      timber: 0x3e3226,
      plinth: { h: 0.4, c: 0x6a665a },
      trim: 0x3e3226,
    },
    floorC: 0x6a5a42,
    open: {
      S: [
        [0, dr(0.6, 1.0, { color: 0x3a4a2a, h: 2.05 })],
        [0, wn(-1.6, { w: 0.7, h: 0.8, b: 1.0, shutters: 0x4a5a2a })],
      ],
      N: [[0, wn(0.4, { w: 0.6, h: 0.7, b: 1.1 })]],
      E: [[0, wn(0, { w: 0.6, h: 0.7, b: 1.1 })]],
    },
    roof: {
      type: "thatch",
      axis: "x",
      pitch: 50,
      oh: 0.6,
      c: 0x6a7a3a,
      pat: PAT.THATCH,
      timber: 0x3e3226,
    },
    chimneys: [
      { x: 1.9, z: -1.4, from: 2.2, top: 5.6, w: 0.6, d: 0.6, c: 0x6a665a },
    ],
    furnish: (b, f) => {
      cauldron(1.3, -0.8, { c: 0x6ae08a });
      wallShelf(-1.2, 1.3, -1.95, 0, 1.8, "jars");
      wallShelf(-1.2, 1.85, -1.95, 0, 1.8, "bottles");
      bed(-1.7, 0.6, 0, { w: 0.95, len: 1.8, blanket: 0x4a5a3a });
      hangingHerbs(0.0, 2.45, 0.2, 6);
      B.push(2.25, 0, 1.4, 0);
      box(0, 0, 0, 0.7, 0.75, 0.5, WOOD.dark, PAT.PLANK);
      box(0, 0.75, 0, 0.66, 0.42, 0.46, 0x9ab8b0, PAT.LEAD, { em: -0.3 });
      box(0, 0.76, 0, 0.6, 0.08, 0.4, 0x4a6a3a, PAT.NOISE);
      colBox(0, 0, 0.7, 0.5, 0, 1.2);
      B.pop(); // the empty toad tank
      SITES.toadTank = b.localY(2.25, b.levels[0], 1.4);
      B.push(-2.2, 0, -1.4, 0.4);
      box(0, 0, 0, 0.12, 1.1, 0.12, WOOD.dark);
      ball(0, 1.25, 0, 0.16, 0x8a6a4a, PAT.NOISE, { sy: 1.3 });
      for (const s of [-1, 1])
        ball(s * 0.06, 1.33, 0.12, 0.04, 0xf2c94a, 0, { em: 0.8 });
      B.pop(); // the stuffed owl
      rug(0.3, 0.3, 0, 1.8, 1.4, 0x5a3a4a);
      candle(-0.4, 0, 1.6, { h: 0.3, light: true, int: 1.2 });
    },
  });
  FAR_KEEP.push({ x: -118, z: 90.4, r: 5 });
  // islands, reeds, willows and drowned trees
  const isles: RegionPoint[] = [];
  for (let i = 0; i < 2600; i++) {
    const x = rnd(-160, -50),
      z = rnd(25, 135),
      w = wFen(x, z);
    if (w < 0.25 || !inWorld(x, z)) continue;
    const h = terrainH(x, z);
    if (Math.abs(x + 118) < 6 && Math.abs(z - 90.4) < 6) continue;
    if (pathInfo(x, z) > 0.02) continue;
    let nearWalk = false;
    for (const S of [SITES.fenWalk.S, SITES.catWalk.S])
      for (const p of S)
        if (Math.abs(p[0] - x) < 2.4 && Math.abs(p[1] - z) < 2.4)
          nearWalk = true;
    if (nearWalk) continue;
    if (h > WATER_Y - 0.15 && h < WATER_Y + 0.35 && R() < 0.5)
      plant("reeds", x, z, rnd(0.8, 1.2), { col: false, dy: 0 });
    else if (h > WATER_Y + 0.25) {
      const k = R();
      if (k < 0.07) plant("willow", x, z, rnd(0.85, 1.2));
      else if (k < 0.12) plant("dead", x, z, rnd(0.8, 1.2));
      else if (k < 0.2)
        plant("bush", x, z, rnd(0.7, 1.0), { col: false, v: 1 });
      else if (k < 0.24) isles.push([x, z]);
    } else if (h < WATER_Y - 0.35 && R() < 0.035)
      plant("dead", x, z, rnd(0.7, 1.0), { dy: -0.25 });
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, TAU),
      r = rnd(5.4, 10);
    const x = -118 + Math.cos(a) * r,
      z = 90.4 + Math.sin(a) * r;
    if (terrainH(x, z) < WATER_Y - 0.2 && R() < 0.6)
      plant("reeds", x, z, rnd(0.8, 1.1), { col: false, dy: 0 });
  }
  lilyPads(-118, 90.4, 10, 26);
  lilyPads(-137, 64, 7, 16);
  lilyPads(-92, 113, 6, 12);
  lilyPads(-100, 60, 8, 10);
  // the drowned rowboat and the posts of an older walk
  B.reset();
  B.to(OUT);
  B.occ = 0;
  {
    const x = -108,
      z = 94,
      y = WATER_Y - 0.25;
    B.push(x, y, z, 0.7, 0.25, 0.15);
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
      0x4a3a2a,
      PAT.PLANK,
      { rx: PI / 2, sz: 0.45 },
    );
    B.pop();
  }
  for (let i = 0; i < 9; i++) {
    const x = -128 + i * 1.9 + rnd(-0.2, 0.2),
      z = 78 + i * 0.6;
    if (terrainH(x, z) > WATER_Y) continue;
    cyl(x, WATER_Y - 0.6, z, 0.07, 0.09, rnd(0.7, 1.1), 5, 0x3e3226, PAT.BARK, {
      rz: rnd(-0.15, 0.15),
    });
  }
  // wisps drift over these pools after dark
  for (const [x, z] of [
    [-90, 58],
    [-104, 66],
    [-112, 98],
    [-124, 80],
    [-133, 70],
    [-96, 104],
    [-140, 92],
    [-84, 72],
    [-128, 104],
    [-110, 112],
  ])
    WISPSPOTS.push({ x, z });
  // wisp-stones: from the western hummocks out to Bartholomew's island, and over the gap to the cat's mere
  wispStones("toad", [-127.4, 69.9], [-136.0, 64.5]);
  {
    const S = SITES.catWalk.S;
    wispStones("cat", S[S.length - 1], [-92.3, 111.6]);
  } // where the boardwalk gives out
  SITES.toadIsle = { x: -137, z: 64 };
  SITES.catIsle = { x: -92, z: 113 };
  B.reset();
  B.to(OUT);
  B.occ = 1;
  {
    const x = -137,
      z = 64,
      y = terrainH(x, z);
    sph(x + 0.6, y - 0.2, z - 0.4, 0.55, 0x6a6a5a, PAT.ROCK, {
      det: 1,
      jit: 0.25,
      sy: 0.6,
    });
    plant("reeds", x - 1.4, z + 0.9, 0.8, { col: false, dy: 0 });
    mushrooms(x - 0.4, z + 0.6, 4, 0x9ad87a, { light: false });
  }
  {
    const x = -92,
      z = 113;
    plant("dead", x + 0.7, z - 0.6, 0.9);
  }
  wayfirePillar("wf_fen", -73.2, 41.6, "Fen edge");
  B.ground = -1;
}
