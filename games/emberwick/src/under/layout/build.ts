// ---- the underground build: heights, rooms, tunnels, cave, then geometry and meshes ------------
import * as THREE from "three";
import { PI, entriesOf, lerp } from "../../core/shared.js";
import { worldMat } from "../../core/materials/world-material.js";
import { MOUTH } from "../../core/terrain/layout.js";
import { addCarve } from "../../core/terrain/carves.js";
import type { Building } from "../../core/geometry/building-state.js";
import { scene } from "../../registry/scene.js";
import { makeWater } from "../../world/water.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import { UGB, UGM, UGMAT, UGP, UGR, UGS, UGZ, setUGMAT } from "../state.js";
import { ugCorridor, ugRect, ugRegion, ugSeg } from "../regions/shapes.js";
import { ugBuildWalls } from "../regions/walls.js";
import { ugFloor, ugSteps, ugWalkables } from "../regions/floors.js";
import { cryptRegions } from "./crypt/layout.js";
import { dressCrypt } from "./crypt/dress.js";
import { caveDress, tunnelDress, ugCheckDepth } from "./dress.js";
import { dressCellar } from "../room-dressing/cellar.js";
import {
  VAULT_APOTHEM,
  VAULT_WALL_THICKNESS,
  dressVault,
} from "../room-dressing/vault.js";
import { dressTunnels } from "../room-dressing/tunnels.js";
import { dressCave } from "../room-dressing/cave.js";
import { V } from "../../village/state.js";

// Each room's floor sits this far under the level above it; its ceiling sits just under that slab.
const FLOOR_BELOW_LEVEL = 3.3;
const CEILING_BELOW_LEVEL = 0.3;
const STAIRWELL_CLEARANCE_BELOW_LEVEL = 1.25;

const CELLAR_HEIGHT = 3.2;
const VAULT_HEIGHT = 3.2;
const DEN_HEIGHT = 2.9;
const TUNNEL_HEIGHT = 2.6;
const CAVE_HEIGHT = 4.6;
const CAVE_MOUTH_HEIGHT = 3.8;

const ROOM_FLOOR_LIFT = 0.01;
const CAVE_FLOOR_LIFT = 0.012;
const CAVE_MOUTH_FLOOR_LIFT = -0.004;

const CAVE_WALL_THICKNESS = 0.75;
const CAVE_MOUTH_WALL_THICKNESS = 0.65;
const CAVE_MOUTH_FLOOR_COLOR = 0x4e4740;

const CELLAR_TO_DEN_WIDTH = 2.5;
const DEN_TO_VAULT_WIDTH = 2.5;
const NORTH_TUNNEL_WIDTH = 2.4;
const CAVE_MOUTH_WIDTH = 3.6;

const CELLAR_FOOTPRINT: RegionPoint[] = [
  [-6.6, -4.72],
  [6.6, -4.72],
  [6.6, 4.1],
  [-6.6, 4.1],
];
const CELLAR_STAIRWELL: RegionPoint[] = [
  [0.95, -4.72],
  [5.45, -4.72],
  [5.45, -3.32],
  [0.95, -3.32],
];
const CELLAR_STAIR_TOP: RegionPoint = [6.2, -4.0];
const CELLAR_DOOR_TO_DEN: RegionPoint = [-6.0, 0];
const CELLAR_TUNNEL_BEND: RegionPoint = [-10.2, 0];
const CELLAR_TUNNEL_TURN: RegionPoint = [-12.4, -23.8];

const VAULT_SIDES = 8;
const VAULT_STAIRWELL: RegionPoint[] = [
  [-3.15, -2.25],
  [-1.95, -2.25],
  [-1.95, 2.25],
  [-3.15, 2.25],
];
const VAULT_DOOR_TO_DEN: RegionPoint = [3.5, 0];
const VAULT_TUNNEL_APPROACH = 1.2;

const DEN_CENTER: RegionPoint = [-17.4, -26.0];
const DEN_WIDTH = 6.4;
const DEN_DEPTH = 5.2;
const DEN_EAST_EXIT: RegionPoint = [2.4, 1.0];
const DEN_WEST_EXIT: RegionPoint = [-2.6, -0.8];
const DEN_VAULT_TUNNEL_BEND: RegionPoint = [-22.4, -29.2];
const DEN_NORTH_EXIT: RegionPoint = [0.2, -2.2];
const NORTH_TUNNEL_STAIR_SEGMENT = 3;

const NORTH_TUNNEL: [RegionPoint, RegionPoint, ...RegionPoint[]] = [
  [-17.6, -36.5],
  [-16.8, -44.6],
  [-16.22, -47.9],
  [-14.65, -52.0],
  [-12.9, -55.6],
];
const TUNNEL_COLLAPSE: RegionPoint = [-17.2, -40.4];

const CAVERN: RegionPoint[] = [
  [-14.6, -53.6],
  [-9.6, -52.6],
  [-4.0, -52.8],
  [0.4, -54.8],
  [2.1, -59.4],
  [1.0, -64.4],
  [-3.0, -67.4],
  [-9.0, -68.4],
  [-14.4, -66.4],
  [-16.9, -62.0],
  [-16.9, -57.6],
];
const CAVE_MOUTH_OUTSIDE = 1.7;
const CAVE_MOUTH_EDGE = 0.1;
const CAVE_MOUTH_DEPTH = 3.6;
const CAVE_MOUTH_DRIFT: RegionPoint = [0.9, -53.4];
const CAVE_MOUTH_LANDING = 1.5;
const CAVE_SOLID_MARGIN = 0.35;

const POOL_RADIUS = 1.5;
const POOL_SEGMENTS = 20;
const POOL_SQUASH_Z = 0.78;
const POOL_WATER_STRENGTH = 0.7;

// Heights of the three floors the tunnels join.
interface UndergroundLevels {
  cellarY: number;
  cellarCeil: number;
  vaultY: number;
  vaultCeil: number;
  denY: number;
  caveY: number;
}

function undergroundLevels(inn: Building, tower: Building): UndergroundLevels {
  const innBase = inn.s.y!;
  const towerBase = tower.s.y!;
  const innGround = innBase + inn.levels[0]!;
  const towerGround = towerBase + tower.levels[0]!;
  const cellarY = innGround - FLOOR_BELOW_LEVEL;
  const vaultY = towerGround - FLOOR_BELOW_LEVEL;
  return {
    cellarY,
    cellarCeil: innGround - CEILING_BELOW_LEVEL,
    vaultY,
    vaultCeil: towerGround - CEILING_BELOW_LEVEL,
    denY: Math.round(((cellarY + vaultY) / 2) * 20) / 20,
    caveY: MOUTH.F,
  };
}

function mapPoints(
  points: RegionPoint[],
  toWorld: (x: number, z: number) => RegionPoint,
): RegionPoint[] {
  return points.map((p) => toWorld(p[0], p[1]));
}

function offsetPoint(origin: RegionPoint, delta: RegionPoint): RegionPoint {
  return [origin[0] + delta[0], origin[1] + delta[1]];
}

export function buildUnderground() {
  setUGMAT(worldMat({ ug: true, rough: 0.92 }));
  const inn = V.inn;
  const tower = V.tower;
  const lv = undergroundLevels(inn, tower);
  Object.assign(UGP, {
    CY: lv.cellarY,
    VY: lv.vaultY,
    DY: lv.denY,
    F: lv.caveY,
  });

  addCellar(inn, lv);
  addVault(tower, lv);
  const north = addDenAndTunnels(inn, tower, lv);
  addCave(lv);
  cryptRegions();

  buildUndergroundGeometry(inn, tower, lv, north);
  buildUndergroundMeshes();
  ugCheckDepth();
}

// ---- the Gilded Goose's cellar ----
function addCellar(inn: Building, lv: UndergroundLevels) {
  const toWorld = (x: number, z: number) => inn.local(x, z);
  const taproomY = inn.s.y! + inn.levels[0]!;
  ugRegion({
    pts: mapPoints(CELLAR_FOOTPRINT, toWorld),
    y: lv.cellarY,
    h: CELLAR_HEIGHT,
    ceil: lv.cellarCeil,
    style: UGS.masonry,
    zone: "cellar",
    lift: ROOM_FLOOR_LIFT,
  });
  ugRegion({
    pts: mapPoints(CELLAR_STAIRWELL, toWorld),
    y: lv.cellarY,
    wall: false,
    floor: false,
    walk: false,
    zone: "cellar",
    maxY: taproomY - STAIRWELL_CLEARANCE_BELOW_LEVEL,
    portal: false,
  });
  UGZ.cellar.stairTop = toWorld(CELLAR_STAIR_TOP[0], CELLAR_STAIR_TOP[1]);
}

// ---- Orrin's undercroft (same octagon as the tower) ----
function addVault(tower: Building, lv: UndergroundLevels) {
  const toWorld = (x: number, z: number) => tower.local(x, z);
  const towerLevelY = tower.s.y! + tower.levels[0]!;
  const radius =
    (VAULT_APOTHEM - VAULT_WALL_THICKNESS) / Math.cos(PI / VAULT_SIDES);
  const corners: RegionPoint[] = [];
  for (let k = 0; k < VAULT_SIDES; k++) {
    const a = PI / VAULT_SIDES + (k * PI) / (VAULT_SIDES / 2);
    corners.push(toWorld(Math.sin(a) * radius, Math.cos(a) * radius));
  }
  ugRegion({
    pts: corners,
    y: lv.vaultY,
    h: VAULT_HEIGHT,
    ceil: lv.vaultCeil,
    style: UGS.arcane,
    zone: "vault",
    lift: ROOM_FLOOR_LIFT,
  });
  ugRegion({
    pts: mapPoints(VAULT_STAIRWELL, toWorld),
    y: lv.vaultY,
    wall: false,
    floor: false,
    walk: false,
    zone: "vault",
    maxY: towerLevelY - STAIRWELL_CLEARANCE_BELOW_LEVEL,
    portal: false,
  });
}

// Where the dressing needs to hang things: the den and the first three bends of the north tunnel.
interface NorthTunnel {
  den: RegionPoint;
  start: RegionPoint;
  bendA: RegionPoint;
  bendB: RegionPoint;
}

// ---- the smugglers' den and its three tunnels ----
function addDenAndTunnels(
  inn: Building,
  tower: Building,
  lv: UndergroundLevels,
): NorthTunnel {
  const { cellarY, vaultY, denY, caveY } = lv;
  const den = DEN_CENTER;
  ugRect(den[0], den[1], DEN_WIDTH, DEN_DEPTH, {
    y: denY,
    h: DEN_HEIGHT,
    style: UGS.earth,
    zone: "den",
    lift: ROOM_FLOOR_LIFT,
  });
  const tunnel = {
    h: TUNNEL_HEIGHT,
    style: UGS.earth,
    zone: "tunnels",
    onWall: tunnelDress,
  };

  const cellarDoor = inn.local(CELLAR_DOOR_TO_DEN[0], CELLAR_DOOR_TO_DEN[1]);
  const cellarBend = inn.local(CELLAR_TUNNEL_BEND[0], CELLAR_TUNNEL_BEND[1]);
  ugCorridor(
    [
      cellarDoor,
      cellarBend,
      CELLAR_TUNNEL_TURN,
      offsetPoint(den, DEN_EAST_EXIT),
    ],
    [cellarY, cellarY + 0.08, lerp(cellarY, denY, 0.6), denY],
    CELLAR_TO_DEN_WIDTH,
    tunnel,
  );

  const vaultDoor = tower.local(VAULT_DOOR_TO_DEN[0], VAULT_DOOR_TO_DEN[1]);
  const vaultApproach: RegionPoint = [
    vaultDoor[0] + VAULT_TUNNEL_APPROACH,
    vaultDoor[1],
  ];
  ugCorridor(
    [
      offsetPoint(den, DEN_WEST_EXIT),
      DEN_VAULT_TUNNEL_BEND,
      vaultApproach,
      vaultDoor,
    ],
    [denY, lerp(denY, vaultY, 0.45), vaultY, vaultY],
    DEN_TO_VAULT_WIDTH,
    tunnel,
  );

  // north: under the hill, then up a rough stair into the troll's cave
  const start = offsetPoint(den, DEN_NORTH_EXIT);
  const [bendA, bendB, ...rest] = NORTH_TUNNEL;
  const rise = [denY, denY + 0.35, denY + 0.75, denY + 1.0, caveY, caveY];
  ugCorridor([start, bendA, bendB, ...rest], rise, NORTH_TUNNEL_WIDTH, {
    ...tunnel,
    stairs: [NORTH_TUNNEL_STAIR_SEGMENT],
  });
  UGP.collapse = TUNNEL_COLLAPSE;
  return { den, start, bendA, bendB };
}

// ---- the troll's cave ----
function addCave(lv: UndergroundLevels) {
  const y = lv.caveY;
  const mouthZ = MOUTH.z;
  const mouthX = MOUTH.x;
  const rock = {
    h: CAVE_MOUTH_HEIGHT,
    style: UGS.rock,
    onWall: caveDress,
    T: CAVE_MOUTH_WALL_THICKNESS,
  };
  ugRegion({
    pts: CAVERN,
    y,
    h: CAVE_HEIGHT,
    style: UGS.rock,
    zone: "cave",
    lift: CAVE_FLOOR_LIFT,
    onWall: caveDress,
    T: CAVE_WALL_THICKNESS,
  });
  ugSeg(
    [mouthX, mouthZ + CAVE_MOUTH_OUTSIDE],
    [mouthX, mouthZ + CAVE_MOUTH_EDGE],
    CAVE_MOUTH_WIDTH,
    y,
    y,
    {
      ...rock,
      zone: null,
      openAt: [[mouthX, mouthZ + CAVE_MOUTH_OUTSIDE]],
      lift: CAVE_MOUTH_FLOOR_LIFT,
      floorC: CAVE_MOUTH_FLOOR_COLOR,
    },
  );
  ugCorridor(
    [
      [mouthX, mouthZ + CAVE_MOUTH_EDGE],
      [mouthX, mouthZ - CAVE_MOUTH_DEPTH],
      [mouthX + CAVE_MOUTH_DRIFT[0], CAVE_MOUTH_DRIFT[1]],
    ],
    [y, y, y],
    CAVE_MOUTH_WIDTH,
    { ...rock, zone: "cave" },
  );
  UGP.mouthIn = [mouthX, mouthZ - CAVE_MOUTH_LANDING];
  // the hillside over the cave stays solid underfoot; only the way in at the mouth is open
  for (const r of UGR)
    if (r.zone === "cave" || r.zone === null)
      addCarve(r.pts, { maxY: y + CAVE_SOLID_MARGIN });
}

function buildUndergroundGeometry(
  inn: Building,
  tower: Building,
  lv: UndergroundLevels,
  north: NorthTunnel,
) {
  for (const r of UGR) {
    if (r.stairs) ugSteps(r);
    else if (r.floor) ugFloor(r);
    ugWalkables(r);
  }
  ugBuildWalls();
  dressCellar(inn, inn.s.y!, lv.cellarY, lv.cellarCeil);
  dressVault(tower, tower.s.y!, lv.vaultY);
  dressTunnels(north.den, lv.denY, north.start, north.bendA, north.bendB);
  dressCave(lv.caveY);
  dressCrypt();
}

function buildUndergroundMeshes() {
  for (const [zone, batch] of entriesOf(UGB)) {
    if (!batch.count) continue;
    const mesh = new THREE.Mesh(batch.toGeometry(), UGMAT!);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData.ug = zone;
    mesh.visible = false;
    scene.add(mesh);
    UGM.push(mesh);
  }
  for (const k in UGB) delete UGB[k];
  if (UGP.pool) buildCavePoolMesh(UGP.pool);
}

// A still pool in the cave, with the same water as the river.
function buildCavePoolMesh(at: { x: number; y: number; z: number }) {
  const geometry = new THREE.CircleGeometry(POOL_RADIUS, POOL_SEGMENTS).rotateX(
    -PI / 2,
  );
  geometry.scale(1, 1, POOL_SQUASH_Z);
  const water = new THREE.Mesh(geometry, makeWater(POOL_WATER_STRENGTH, true));
  water.position.set(at.x, at.y, at.z);
  water.renderOrder = 1;
  water.userData.ug = "cave";
  water.visible = false;
  scene.add(water);
  UGM.push(water);
}
