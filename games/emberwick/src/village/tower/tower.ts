// ---- Orrin's Tower: three floors of wizard's rooms under a slate cone ----
import { PI } from '../../core/shared.js';
import { PAT } from '../../core/materials/pattern_ids_uniforms.js';
import { Building } from '../../build/building_state.js';
import { buildOct } from '../../build/octagonal.js';
import { V } from '../state.js';
import { addTowerFinial, towerOpenings } from './openings.js';
import { furnishAlchemyLab } from './alchemy_lab.js';
import { furnishLibrary } from './library.js';
import { furnishObservatory } from './observatory.js';
import { dressTowerGrounds } from './grounds.js';


const TOWER_RADIUS = 4.6;
const TOWER_WALL_THICKNESS = 0.38;
export const TOWER_WALL_TOP = 10.4;
export const TOWER_ROOF_HEIGHT = 7.6;
const TOWER_ROOF_OVERHANG = 0.6;
const TOWER_STONE_COLOR = 0x8e95a2;
export const TOWER_TRIM_COLOR = 0x3a3040;
const TOWER_ARCANE_COLOR = 0x4b4a78;

export const TOWER_FLOOR = { alchemyLab: 0, library: 1, observatory: 2 } as const;

export function buildTower() {
  V.tower = buildOct({
    id: "tower",
    name: "Orrin's Tower",
    sub: "Wizard",
    x: -30,
    z: -31,
    R: TOWER_RADIUS,
    t: TOWER_WALL_THICKNESS,
    levels: [0.3, 3.7, 7.1],
    wallTop: TOWER_WALL_TOP,
    floorNames: ["Alchemy lab", "Library", "Observatory"],
    mapColor: TOWER_ARCANE_COLOR,
    style: {
      ext: TOWER_STONE_COLOR,
      extPat: PAT.STONE,
      int: 0x8c877c,
      intPat: PAT.STONE,
      trim: TOWER_TRIM_COLOR,
      sill: 0x6a6a74,
    },
    floorC: 0x77726a,
    open: towerOpenings(),
    cellar: {
      hole: [-3.15, -2.25, -1.95, 2.25],
      rails: [
        [-1.92, -2.28, -1.92, 2.25],
        [-3.3, -2.28, -1.92, -2.28],
      ],
    },
    stairs: [
      {
        from: 0,
        x: 2.15,
        z: 0,
        ry: 0,
        w: 1.1,
        len: 4.4,
        open: "L",
        rails: [
          [1.45, -2.25, 1.45, 2.05],
          [1.45, -2.25, 2.95, -2.25],
        ],
      },
      {
        from: 1,
        x: -2.15,
        z: 0,
        ry: PI,
        w: 1.1,
        len: 4.4,
        open: "L",
        rails: [
          [-1.45, 2.25, -1.45, -2.05],
          [-1.45, 2.25, -2.95, 2.25],
        ],
      },
    ],
    roof: {
      h: TOWER_ROOF_HEIGHT,
      oh: TOWER_ROOF_OVERHANG,
      c: TOWER_ARCANE_COLOR,
      pat: PAT.SLATE,
    },
    roofExtra: addTowerFinial,
    furnish: furnishTowerFloor,
    exterior: dressTowerGrounds,
  });
}

function furnishTowerFloor(b: Building, floor: number) {
  if (floor === TOWER_FLOOR.alchemyLab) furnishAlchemyLab(b);
  else if (floor === TOWER_FLOOR.library) furnishLibrary(b);
  else furnishObservatory(b);
}

// A point against the inner face of octagon wall `k`, and the angle that faces the room.
export function towerWallPos(k: number, inset = 0.25): [number, number, number] {
  const a = (k * PI) / 4;
  const d = TOWER_RADIUS * Math.cos(PI / 8) - TOWER_WALL_THICKNESS - inset;
  return [Math.sin(a) * d, Math.cos(a) * d, a + PI];
}
