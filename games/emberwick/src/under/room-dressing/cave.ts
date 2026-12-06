// The troll's cave. Coordinates are cave-local; `floorY` is the cave floor. The seeded RNG
// calls keep their order.
import { PI, TAU, pick, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import {
  box,
  cyl,
  lathe,
  pumpkin,
  sph,
} from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import { MOUTH } from "../../core/terrain/layout.js";
import { MET, WOOD, fire, light } from "../../props/context.js";
import { chest, crate } from "../../props/interior-fixtures.js";
import { armorStand } from "../../props/specialty-fixtures.js";
import { fence } from "../../props/outdoor.js";
import { UGP, ugBatch } from "../state.js";
import { ugIn } from "../props/scope.js";
import {
  boulder,
  crystalCluster,
  mushrooms,
  stalagmite,
} from "../props/cave.js";
import { bones, coinPile, skull } from "../props/remains.js";

// Straw nest against the back wall, the club leaning beside it, and the remains of supper.
function addTrollNest(): void {
  const nestX = -6.2;
  const nestZ = -66.0;
  const clubX = nestX + 3.0;
  const clubZ = nestZ - 0.7;

  lathe(
    nestX,
    -0.02,
    nestZ + 0.3,
    [
      [0.001, 0],
      [2.5, 0],
      [2.3, 0.22],
      [1.6, 0.38],
      [0.001, 0.32],
    ],
    16,
    0xb89a52,
    PAT.STRAW,
    { sx: 1.25 },
  );
  for (let i = 0; i < 4; i++) {
    box(
      nestX + rnd(-1.6, 1.6),
      0.3,
      nestZ + rnd(-0.4, 1.4),
      rnd(0.8, 1.3),
      0.08,
      rnd(0.6, 1.0),
      pick([0x4a3a2a, 0x6a5a48, 0x3a2e24]),
      PAT.NOISE,
      { ry: rnd(0, 3), rx: rnd(-0.1, 0.1) },
    );
  }

  B.push(clubX, 0, clubZ, -0.4, 0, 0.25);
  cyl(0, 0, 0, 0.13, 0.09, 2.2, 7, 0x6a4a30, PAT.BARK);
  sph(0, 2.15, 0, 0.32, 0x5a3e28, PAT.BARK, { det: 1, jit: 0.25, sy: 1.4 });
  for (let i = 0; i < 5; i++) {
    cyl(0, 1.9 + i * 0.12, 0, 0.0, 0.07, 0.22, 4, 0x8a8a8a, PAT.METAL, {
      rz: PI / 2,
      ry: i * 1.3,
    });
  }
  B.pop();
  colCirc(clubX, clubZ, 0.3, -0.5, 2.5);

  bones(nestX - 2.6, nestZ + 1.4, 7);
  bones(nestX + 2.3, nestZ + 2.3, 5);
  skull(nestX + 1.3, 0.3, nestZ + 2.6, 0.6, 1.8);
}

// A ring of stones round the fire, and a pumpkin on the spit.
function addTrollCampfire(): void {
  const fireX = -5.3;
  const fireZ = -61.4;
  const stoneCount = 9;
  for (let i = 0; i < stoneCount; i++) {
    const angle = (i / stoneCount) * TAU;
    sph(
      fireX + Math.cos(angle) * 0.62,
      0.05,
      fireZ + Math.sin(angle) * 0.62,
      0.17,
      vary(0x6a645c, 0.1),
      PAT.STONE,
      { det: 0, jit: 0.2, sy: 0.7 },
    );
  }
  fire(fireX, 0.02, fireZ, 0.95, {
    int: 9,
    range: 10,
    color: 0xff7a2a,
    kf: "troll_fire",
    lit: false,
    label: "the troll’s fire",
  });
  for (const side of [-1, 1]) {
    B.push(fireX + side * 0.85, 0, fireZ, 0);
    cyl(0, 0, 0, 0.03, 0.04, 1.2, 5, WOOD.dark, PAT.BARK);
    cyl(0, 1.1, 0, 0.02, 0.03, 0.25, 4, WOOD.dark, 0, { rz: side * 0.5 });
    B.pop();
  }
  cyl(fireX + 1.1, 1.12, fireZ, 0.03, 0.03, 2.2, 5, WOOD.mid, 0, {
    rz: PI / 2,
  });
  pumpkin(fireX, 0.82, fireZ, 0.3, 0xc8561a);
  colCirc(fireX, fireZ, 0.9, -0.5, 1.4);
}

// Stolen pumpkins heaped up, and a crate stencilled for Farmer Wil.
function addPumpkinHill(): void {
  const hillX = 0.1;
  const hillZ = -60.4;
  const pumpkinCount = 11;
  const topLayerStart = 8;
  for (let i = 0; i < pumpkinCount; i++) {
    const angle = rnd(0, TAU);
    const distance = rnd(0, 0.9);
    pumpkin(
      hillX + Math.cos(angle) * distance,
      i >= topLayerStart ? 0.3 : 0,
      hillZ + Math.sin(angle) * distance,
      rnd(0.2, 0.36),
      pick([0xd8661c, 0xe07a24, 0xc85a1a, 0xe8a03a]),
    );
  }
  crate(hillX - 1.2, hillZ + 1.1, 0.4, 0.6);
  box(hillX - 1.2, 0.3, hillZ + 1.41, 0.36, 0.12, 0.01, 0x2a2018, 0, {
    ry: 0.4,
  });
  colCirc(hillX, hillZ, 1.0, -0.5, 1.2);
}

function addTrollHoard(): void {
  const coinX = -13.1;
  const coinZ = -63.6;
  coinPile(coinX, coinZ, 0.95);
  chest(-14.5, -62.0, 0.9, 0x5a3a24);
  chest(-11.9, -65.2, -0.6, 0x4a2a1a);

  B.push(-12.3, 0.02, -61.9, 0.7, 0, PI / 2 - 0.15);
  armorStand(0, 0, 0);
  B.pop();

  for (let i = 0; i < 3; i++) {
    box(
      -14.0 + i * 0.35,
      0.05,
      -64.8 + i * 0.2,
      0.06,
      0.02,
      1.0,
      MET.steel,
      PAT.METAL,
      {
        ry: 0.6 + i * 0.5,
      },
    );
  }

  B.push(-15.0, 0.25, -64.2, 0.3, 1.2);
  cyl(0, 0, 0, 0.42, 0.42, 0.06, 12, 0x7a2a2a, PAT.NOISE);
  sph(0, 0.06, 0, 0.11, MET.gold, PAT.METAL, { det: 0, sy: 0.4 });
  B.pop();

  colCirc(coinX, coinZ, 1.1, -0.5, 1.0);
}

// The missing sheep, penned with sticks.
function addSheepPen(): void {
  fence(
    [
      [-2.9, -55.4],
      [-2.9, -57.9],
      [-0.2, -57.9],
      [-0.2, -55.4],
      [-1.9, -55.4],
    ],
    {
      c: 0x5a4a38,
      h: 0.8,
    },
  );
  UGP.sheepPen = [-2.6, -57.6, -0.5, -55.7];
}

// A still pool fed by drips, rimmed with stones.
function addCavePool(floorY: number): void {
  const x = -11.4;
  const z = -58.4;
  const rimStoneCount = 14;
  for (let i = 0; i < rimStoneCount; i++) {
    const angle = (i / rimStoneCount) * TAU;
    sph(
      x + Math.cos(angle) * 1.6,
      0.02,
      z + Math.sin(angle) * 1.25,
      rnd(0.18, 0.32),
      vary(0x5f5850, 0.1),
      PAT.STONE,
      { det: 0, jit: 0.25, sy: 0.5 },
    );
  }
  cyl(x, -0.03, z, 1.55, 1.55, 0.05, 18, 0x10181a, 0, { sz: 0.78 });
  colCirc(x, z, 1.4, -0.5, 0.6);
  UGP.pool = { x, y: floorY + 0.05, z };
}

const CAVE_STALAGMITES: [number, number, number][] = [
  [-15.6, -55.6, 1.6],
  [-16.0, -58.6, 1.1],
  [-15.4, -64.6, 2.0],
  [-10.8, -67.5, 1.4],
  [-1.2, -66.4, 1.8],
  [1.0, -61.2, 1.2],
  [1.3, -56.6, 1.5],
  [-4.8, -53.6, 1.0],
  [-12.6, -53.9, 0.9],
  [-8.8, -57.4, 0.7],
  [-2.8, -63.4, 0.6],
];

const CAVE_BOULDERS: [number, number, number][] = [
  [-16.2, -61.2, 0.8],
  [1.6, -64.0, 0.9],
  [-0.4, -53.9, 0.7],
  [-9.6, -68.0, 0.9],
];

// Stalagmites, boulders and bones around the edges.
function addCaveRockAndBones(): void {
  for (const [x, z, height] of CAVE_STALAGMITES) stalagmite(x, z, height);
  for (const [x, z, size] of CAVE_BOULDERS)
    boulder(x, z, size, 0x6a645c, { y: 0 });
  bones(-8.6, -55.6, 5);
  bones(-2.4, -64.6, 4);
  bones(MOUTH.x + 0.8, -52.0, 4);
}

// Glowing mushrooms and crystals, and grey daylight spilling in at the mouth.
function addCaveGlow(): void {
  mushrooms(-15.9, -59.6, 7, 0x5af0d0);
  mushrooms(1.3, -58.0, 6, 0x7af08a);
  mushrooms(-10.6, -53.4, 6, 0x5ad8f0, { int: 1.6 });
  mushrooms(-1.8, -67.0, 6, 0x5af0d0);
  mushrooms(MOUTH.x - 1.3, MOUTH.z - 3.4, 4, 0x5af0d0, { int: 1.2 });
  crystalCluster(-14.8, -65.6, 1.2, 0xb07aff);
  crystalCluster(1.2, -62.6, 1.0, 0x7ab0ff, { int: 2.5 });
  light(MOUTH.x, 2.4, MOUTH.z - 1.2, {
    color: 0xc8d8ff,
    int: 3.5,
    range: 8,
    glow: 0,
    flick: 0,
    day: 1,
    prio: 1,
  });
}

export function dressCave(F: number) {
  ugIn("cave", () => {
    B.reset();
    B.to(ugBatch("cave"));
    B.occ = 0;
    B.push(0, F, 0, 0);
    UGP.troll = { x: -6.2, y: F, z: -66.0 };
    addTrollNest();
    addTrollCampfire();
    addPumpkinHill();
    addTrollHoard();
    addSheepPen();
    addCavePool(F);
    addCaveRockAndBones();
    addCaveGlow();
    B.pop();
  });
  UGP.bats = [
    [-7.0, -60.0, F + 2.8, 2.6],
    [-10.0, -63.5, F + 3.1, 2.0],
    [-2.5, -59.5, F + 2.6, 1.7],
    [-12.5, -57.0, F + 2.9, 1.4],
  ];
}
