import * as THREE from "three";
import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { worldMat } from "../../core/materials/world-material.js";
import { Batch, OUT } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { emit } from "../../core/geometry/emission.js";
import { geoSrc } from "../../core/geometry/geometry-sources.js";
import {
  box,
  cyl,
  lathe,
  pumpkin,
  sph,
  torus,
} from "../../core/geometry/primitives.js";
import { addCircW, colCirc } from "../../core/physics.js";
import { addEmitter } from "../../core/emitters.js";
import type { GeomColor, GeomVec3 } from "../../props/context.js";
import { MET, WOOD } from "../../props/context.js";
import { bench } from "../../props/furniture.js";
import { hayBale } from "../../props/specialty-fixtures.js";
import {
  jackOLantern,
  marketStall,
  noticeBoard,
  scarecrow,
  signpost,
  well,
} from "../../props/outdoor.js";
import { festivalLine } from "../../props/festival.js";
import { PLAZA, scene } from "../../registry/scene.js";
import { makeWater } from "../../world/water.js";

const PLAZA_SEGMENTS = 56;
const PLAZA_LIFT = 0.035;
const PLAZA_PAVING_COLOR = 0xa29a8a;
const PLAZA_KERB_COLOR = 0x8a8478;
const PLAZA_KERB_RADIUS = 0.14;
const PLAZA_KERB_SIDES = 4;
const PLAZA_KERB_LIFT = 0.02;
const PLAZA_ROUGHNESS = 0.9;

const FOUNTAIN_FACETS = 8;
const FOUNTAIN_FACET_TURN = PI / 8;
const FOUNTAIN_STONE_COLOR = 0x9a948a;
const FOUNTAIN_TRIM_COLOR = 0xb0aa9e;
const FOUNTAIN_COLUMN_COLOR = 0xa8a296;
const FOUNTAIN_BASIN_HEIGHT = 0.65;
const FOUNTAIN_COLLISION_RADIUS = 2.9;
const FOUNTAIN_BOWL_Y = 1.8;
const FOUNTAIN_BOWL_PROFILE: [number, number][] = [
  [0.2, 0],
  [0.8, 0.2],
  [1.05, 0.42],
  [0.95, 0.45],
  [0.001, 0.3],
];
const FOUNTAIN_BOWL_SEGMENTS = 12;
const FOUNTAIN_SPOUT_Y = 2.2;
const FOUNTAIN_FINIAL_Y = 2.95;
const FOUNTAIN_FINIAL_RADIUS = 0.18;
const FOUNTAIN_LOWER_WATER = {
  radius: 2.55,
  segments: 8,
  y: 0.58,
  strength: 0.6,
};
const FOUNTAIN_UPPER_WATER = {
  radius: 0.95,
  segments: 12,
  y: 2.18,
  strength: 0.25,
};

const FESTIVAL_POLE_COUNT = 8;
const FESTIVAL_POLE_RADIUS = 8.7;
const FESTIVAL_POLE_HEIGHT = 4.7;
const FESTIVAL_POLE_TIP_HEIGHT = 0.3;
const FESTIVAL_POLE_TOP_Y = 4.45;
const FESTIVAL_BANNER_COLORS = [0xb83a30, 0xe0b23a] as const;
const FESTIVAL_BULB_COLORS = [0xff5a3a, 0xffc04a, 0xff8a2a, 0xe8e0a0, 0xff6aa0];
const FESTIVAL_CROSS_SAG = 1.2;
const FESTIVAL_CROSS_BULBS = 13;
const FESTIVAL_RING_SAG = 0.7;
const FESTIVAL_RING_BULBS = 5;
const FESTIVAL_BULB_LIGHT = { int: 0, range: 1, glow: 0.5, night: 1 };
const PLAZA_LANTERN_LIGHTS = [
  {
    x: 0,
    y: 3.6,
    z: 0,
    color: 0xffb060,
    int: 9,
    range: 13,
    glow: 0,
    night: 1,
    prio: 1,
  },
  {
    x: 5.0,
    y: 3.4,
    z: 0,
    color: 0xff9a50,
    int: 5,
    range: 9,
    glow: 0,
    night: 1,
  },
  {
    x: -5.0,
    y: 3.4,
    z: 0,
    color: 0xff9a50,
    int: 5,
    range: 9,
    glow: 0,
    night: 1,
  },
];

const MARKET_STALLS: {
  x: number;
  z: number;
  goods: "cloth" | "produce" | "pots";
  cloth: GeomColor;
}[] = [
  { x: -5.6, z: 5.2, goods: "produce", cloth: 0xb83a30 },
  { x: 5.9, z: 4.9, goods: "cloth", cloth: 0x3a6a8a },
  { x: 6.0, z: -5.0, goods: "pots", cloth: 0x6a8a3a },
];

// x, z, turn of each hay bale that carries a pumpkin cluster
const HARVEST_BALE_SPOTS: [number, number, number][] = [
  [-6.9, -4.6, 0.5],
  [-1.2, -8.2, -0.3],
  [0.8, 8.3, 0.2],
  [8.6, 0.6, 1.4],
];
const PLAZA_BENCH_SPOTS: [number, number][] = [
  [-2.6, 7.1],
  [2.6, -7.2],
  [-7.4, 1.6],
];
const PLAZA_BENCH_LENGTH = 1.6;

function addWaterDisc(
  radius: number,
  segments: number,
  y: number,
  strength: number,
  turn?: number,
) {
  const geo = new THREE.CircleGeometry(radius, segments).rotateX(-PI / 2);
  if (turn !== undefined) geo.rotateY(turn);
  const water = new THREE.Mesh(geo, makeWater(strength));
  water.position.set(0, y, 0);
  water.renderOrder = 1;
  scene.add(water);
}

export function buildPlazaGround() {
  const geo = new THREE.CircleGeometry(PLAZA.r, PLAZA_SEGMENTS);
  geo.rotateX(-PI / 2);
  const batch = new Batch();
  B.to(batch);
  emit(
    geoSrc("plaza", () => geo, true),
    null,
    PLAZA_PAVING_COLOR,
    PAT.COBBLE,
    { occ: 0 },
  );
  torus(
    0,
    PLAZA_KERB_LIFT,
    0,
    PLAZA.r,
    PLAZA_KERB_RADIUS,
    PLAZA_KERB_SIDES,
    PLAZA_SEGMENTS,
    PLAZA_KERB_COLOR,
    PAT.STONE,
    { rx: PI / 2, occ: 0 },
  );
  const mesh = new THREE.Mesh(
    batch.toGeometry(),
    worldMat({ rough: PLAZA_ROUGHNESS }),
  );
  mesh.position.y = PLAZA_LIFT;
  mesh.receiveShadow = true;
  scene.add(mesh);
  B.to(OUT);
}

export function buildFountain() {
  const facetTurn = { r0: FOUNTAIN_FACET_TURN };
  B.push(0, 0, 0, 0);
  cyl(
    0,
    0,
    0,
    2.7,
    2.8,
    FOUNTAIN_BASIN_HEIGHT,
    FOUNTAIN_FACETS,
    FOUNTAIN_STONE_COLOR,
    PAT.STONE,
    facetTurn,
  );
  cyl(
    0,
    FOUNTAIN_BASIN_HEIGHT,
    0,
    2.85,
    2.85,
    0.12,
    FOUNTAIN_FACETS,
    FOUNTAIN_TRIM_COLOR,
    PAT.STONE,
    facetTurn,
  );
  cyl(
    0,
    0,
    0,
    0.45,
    0.6,
    1.9,
    FOUNTAIN_FACETS,
    FOUNTAIN_COLUMN_COLOR,
    PAT.STONE,
    facetTurn,
  );
  lathe(
    0,
    FOUNTAIN_BOWL_Y,
    0,
    FOUNTAIN_BOWL_PROFILE,
    FOUNTAIN_BOWL_SEGMENTS,
    FOUNTAIN_TRIM_COLOR,
    PAT.STONE,
  );
  cyl(
    0,
    FOUNTAIN_SPOUT_Y,
    0,
    0.12,
    0.2,
    0.7,
    FOUNTAIN_FACETS,
    FOUNTAIN_COLUMN_COLOR,
    PAT.STONE,
  );
  sph(0, FOUNTAIN_FINIAL_Y, 0, FOUNTAIN_FINIAL_RADIUS, MET.gold, PAT.METAL, {
    det: 1,
  });
  addCircW(0, 0, FOUNTAIN_COLLISION_RADIUS, -1, 2);
  B.pop();
  const lower = FOUNTAIN_LOWER_WATER,
    upper = FOUNTAIN_UPPER_WATER;
  addWaterDisc(
    lower.radius,
    lower.segments,
    lower.y,
    lower.strength,
    FOUNTAIN_FACET_TURN,
  );
  addWaterDisc(upper.radius, upper.segments, upper.y, upper.strength);
}

// Poles stand on a ring round the plaza; lantern lines run across it and between neighbours.
function buildFestivalPoles(): GeomVec3[] {
  const tops: GeomVec3[] = [];
  for (let k = 0; k < FESTIVAL_POLE_COUNT; k++) {
    const a = PI / 8 + (k * PI) / 4,
      x = Math.sin(a) * FESTIVAL_POLE_RADIUS,
      z = Math.cos(a) * FESTIVAL_POLE_RADIUS;
    B.push(x, 0, z, -a);
    cyl(0, 0, 0, 0.12, 0.15, FESTIVAL_POLE_HEIGHT, 6, WOOD.dark, PAT.BARK);
    cyl(
      0,
      FESTIVAL_POLE_HEIGHT,
      0,
      0.0,
      0.14,
      FESTIVAL_POLE_TIP_HEIGHT,
      6,
      MET.gold,
      PAT.METAL,
    );
    box(
      0,
      3.6,
      0.06,
      0.05,
      1.1,
      0.4,
      FESTIVAL_BANNER_COLORS[k % 2 ? 0 : 1],
      PAT.NOISE,
    );
    colCirc(0, 0, 0.18, 0, 4);
    B.pop();
    tops.push([x, FESTIVAL_POLE_TOP_Y, z]);
  }
  return tops;
}

export function buildFestivalLines() {
  const poles = buildFestivalPoles();
  const bulbs: { p: THREE.Vector3; c: GeomColor }[] = [];
  const half = FESTIVAL_POLE_COUNT / 2;
  for (let k = 0; k < half; k++)
    bulbs.push(
      ...festivalLine(
        poles[k]!,
        poles[k + half]!,
        FESTIVAL_CROSS_SAG,
        FESTIVAL_CROSS_BULBS,
        FESTIVAL_BULB_COLORS,
      ),
    );
  for (let k = 0; k < FESTIVAL_POLE_COUNT; k++)
    bulbs.push(
      ...festivalLine(
        poles[k]!,
        poles[(k + 1) % FESTIVAL_POLE_COUNT]!,
        FESTIVAL_RING_SAG,
        FESTIVAL_RING_BULBS,
        FESTIVAL_BULB_COLORS,
      ),
    );
  for (const bulb of bulbs)
    addEmitter(bulb.p.x, bulb.p.y, bulb.p.z, {
      color: bulb.c,
      ...FESTIVAL_BULB_LIGHT,
    });
  for (const { x, y, z, ...light } of PLAZA_LANTERN_LIGHTS)
    addEmitter(x, y, z, light);
}

export function placeMarketStalls() {
  for (const { x, z, goods, cloth } of MARKET_STALLS)
    marketStall(x, z, Math.atan2(-x, -z), { goods, cloth });
}

export function placePlazaDecor() {
  for (const [x, z, turn] of HARVEST_BALE_SPOTS) {
    hayBale(x, z, turn);
    pumpkin(x + 0.3, 0.5, z + 0.1, 0.18);
    jackOLantern(x - 0.25, z - 0.1, 0.2, turn, 0.5);
    pumpkin(x + 0.7, 0, z - 0.6, 0.24);
    pumpkin(x - 0.9, 0, z + 0.5, 0.16, 0xe8a03a);
  }
  for (const [x, z] of PLAZA_BENCH_SPOTS)
    bench(x, z, Math.atan2(-x, -z), PLAZA_BENCH_LENGTH, { back: true });
  noticeBoard(-9.2, -4.6, Math.atan2(9.2, 4.6));
  scarecrow(9.4, -3.2, -0.8);
  signpost(10.8, 7.4, 0.3, [0, PI * 0.5, PI]);
  well(-12.5, 13.0);
}
