import * as THREE from "three";
import { PI, col } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { Batch } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { ball, box, cyl, torus } from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import {
  ANIMS,
  MET,
  SPARKLES,
  WOOD,
  candle,
  light,
} from "../../props/context.js";
import { bookshelf, chair, table } from "../../props/furniture.js";
import { rug } from "../../props/interior_fixtures.js";
import { telescope } from "../../props/specialty_fixtures.js";
import type { Building } from "../../core/geometry/building_state.js";
import { withLocal } from "../../core/geometry/building_state.js";
import { TOWER_FLOOR, towerWallPos } from "./dimensions.js";

const ORRERY_POSITION = { x: 0, y: 1.12, z: 0.5 };
const ORRERY_TURN_RATE = 0.25;
const ORRERY_PLANET_COLORS = [0x8ab0d8, 0xd87a4a, 0x6ad89a, 0xd8c8a0];

export function furnishObservatory(b: Building) {
  telescope(1.85, -1.9, -PI / 4);
  rug(0, 0.1, 0, 3.0, 3.0, 0x1e2a5a);
  addOrrery(b);
  addScryingPedestal(b);
  addStarChartTable();
  for (const k of [1, 6]) {
    const [x, z, a] = towerWallPos(k, 0.2);
    bookshelf(x, z, a, { w: 1.4, h: 1.6, n: 4 });
  }
  chair(0.2, -0.2, -PI / 3, { cushion: 0x2a3a6a });
}

// Brass rings and planets around a sun, on an arm that turns slowly. The arm is its own mesh.
function addOrrery(b: Building) {
  B.push(0, 0, 0.5, 0);
  cyl(0, 0, 0, 0.28, 0.34, 0.08, 10, WOOD.dark);
  cyl(0, 0.08, 0, 0.05, 0.05, 1.0, 6, MET.brass, PAT.METAL);
  colCirc(0, 0, 0.5, 0, 1.6);
  B.pop();
  const group = b.furnGroup(TOWER_FLOOR.observatory);
  const arm = new Batch();
  const base = B.m
    .clone()
    .multiply(
      new THREE.Matrix4().makeTranslation(
        ORRERY_POSITION.x,
        ORRERY_POSITION.y,
        ORRERY_POSITION.z,
      ),
    );
  withLocal(() => {
    B.to(arm);
    ball(0, 0, 0, 0.13, 0xffc04a, 0, { em: 1.8 });
    for (let i = 0; i < ORRERY_PLANET_COLORS.length; i++) {
      const r = 0.3 + i * 0.16;
      const a = i * 1.9;
      box(
        (Math.cos(a) * r) / 2,
        -0.01,
        (Math.sin(a) * r) / 2,
        r,
        0.015,
        0.015,
        MET.brass,
        PAT.METAL,
        {
          ry: -a,
        },
      );
      ball(
        Math.cos(a) * r,
        0,
        Math.sin(a) * r,
        0.04 + i * 0.012,
        ORRERY_PLANET_COLORS[i],
        0,
      );
    }
    torus(0, 0, 0, 0.62, 0.012, 4, 24, MET.brass, PAT.METAL, {
      rx: PI / 2 + 0.3,
    });
  });
  const mesh = new THREE.Mesh(arm.toGeometry(), group.mat);
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = true;
  group.extra.push(mesh);
  const spin = new THREE.Matrix4();
  ANIMS.push((_dt, t) => {
    spin.makeRotationY(t * ORRERY_TURN_RATE);
    mesh.matrix.multiplyMatrices(base, spin);
  });
}

// A wooden stand holding a glowing violet orb.
function addScryingPedestal(b: Building) {
  B.push(-1.2, 0, 1.9, 0);
  cyl(0, 0, 0, 0.2, 0.25, 0.9, 6, WOOD.dark, PAT.PLANK);
  ball(0, 1.05, 0, 0.2, 0xc6a8ff, 0, { em: 1.2 });
  torus(0, 0.92, 0, 0.16, 0.03, 4, 10, MET.brass, PAT.METAL, { rx: PI / 2 });
  colCirc(0, 0, 0.3, 0, 1.3);
  B.pop();
  light(-1.2, 1.4, 1.9, {
    color: 0xb090ff,
    int: 3.5,
    range: 6,
    glow: 0.8,
    flick: 0.04,
  });
  SPARKLES.push({
    p: B.wp(-1.2, 1.05, 1.9),
    r: 0.3,
    c: col(0xd8c0ff),
    rate: 2,
    b,
    f: TOWER_FLOOR.observatory,
  });
}

function addStarChartTable() {
  const [x, z, a] = towerWallPos(4, 0.45);
  table(x, z, a, 1.4, 0.7, { c: WOOD.dark });
  B.push(x, 0, z, a);
  box(0, 0.79, 0, 0.9, 0.01, 0.5, 0xe8dcb8, PAT.NOISE);
  candle(0.5, 0.79, 0.1, { light: true });
  B.pop();
}
