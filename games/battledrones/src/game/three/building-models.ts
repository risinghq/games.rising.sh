import * as THREE from "three";
import type { BuildingKind, Faction } from "../../sim/types";
import type { ModelBuilder, Vec3 } from "./builder";
import { GANTRY_STAGES, gantryStage } from "./goliath";
import { botStatic, J } from "./infantry";
import { unitScale } from "./unit-scale";
import {
  GM,
  GM_D,
  GM_L,
  TRACK,
  BARREL,
  AMBER,
  WHITE,
  HAZ,
  HAZ_D,
  EXHAUST,
  type Team,
  teamFaction,
  type ModelDef,
  partB,
  siteB,
  barrel,
  barrelTip,
  light,
} from "./model-kit";

export const BUILDING_MODELS: Record<BuildingKind, (t: Team) => ModelDef> = {
  hq: (t) => {
    const b = siteB();
    b.block(2.9, 0.16, 2.9, [0, 0.06, 0], GM_D, { taper: 0.03, bevel: 0.04 });
    b.block(2.3, 0.44, 2.3, [0, 0.36, 0], GM, { taper: 0.08, bevel: 0.07 });
    // team bands from the dome out to each side
    for (const [x, z, ry] of [
      [0, -0.86, 0],
      [0, 0.86, 0],
      [0.86, 0, Math.PI / 2],
      [-0.86, 0, Math.PI / 2],
    ] as Vec3[])
      b.block(0.36, 0.03, 0.3, [x, 0.592, z], t.main, {
        rot: [0, ry, 0],
        bevel: 0.015,
      });
    for (const x of [-1.05, 1.05])
      for (const z of [-1.05, 1.05]) {
        b.drum(0.31, 0.26, 0.74, 8, [x, 0.37, z], GM, { bevel: 0.03 });
        b.drum(0.28, 0.24, 0.1, 8, [x, 0.79, z], t.main, { bevel: 0.03 });
        b.drum(0.17, 0.13, 0.06, 8, [x, 0.87, z], GM_L, { bevel: 0.015 });
        light(b, [x, 0.92, z], 0.06);
      }
    b.sphere(0.74, [0, 0.56, 0], GM_L, { w: 16, h: 7, phi: Math.PI / 2 });
    b.torus(0.75, 0.06, [0, 0.6, 0], t.main, {
      rot: [Math.PI / 2, 0, 0],
      seg: 24,
    });
    b.torus(0.55, 0.03, [0, 1.06, 0], GM_D, {
      rot: [Math.PI / 2, 0, 0],
      seg: 20,
    });
    // command cab on the crown: amber windows, a team roof, the mast and beacon
    b.drum(0.24, 0.22, 0.14, 8, [0, 1.3, 0], GM_D, { bevel: 0.02 });
    b.drum(0.245, 0.245, 0.04, 8, [0, 1.3, 0], AMBER, { glow: 0.8, bevel: 0 });
    b.drum(0.22, 0.16, 0.06, 8, [0, 1.4, 0], t.main, { bevel: 0.02 });
    b.cyl(0.022, 0.04, 0.5, 6, [0, 1.68, 0], GM_D);
    b.sphere(0.06, [0, 1.95, 0], AMBER, { glow: 1, w: 6, h: 4 });
    // comms dish on the north-east roof
    b.cyl(0.03, 0.05, 0.16, 6, [0.66, 0.66, -0.66], GM_D);
    b.sphere(0.24, [0.66, 0.92, -0.7], GM_L, {
      w: 10,
      h: 3,
      phi: 0.9,
      rot: [Math.PI - 0.6, 0.7, 0],
    });
    b.sphere(0.025, [0.66, 0.86, -0.66], AMBER, { glow: 1, w: 5, h: 3 });
    for (const [x, z, ry] of [
      [0, 1.16, 0],
      [0, -1.16, 0],
      [1.16, 0, Math.PI / 2],
      [-1.16, 0, Math.PI / 2],
    ] as Vec3[])
      b.box(1.0, 0.17, 0.025, [x, 0.4, z], t.main, { rot: [0, ry, 0] });
    for (const [x, z, ry] of [
      [0, -1.17, 0],
      [1.17, 0, Math.PI / 2],
      [-1.17, 0, Math.PI / 2],
    ] as Vec3[])
      b.box(0.8, 0.035, 0.02, [x, 0.25, z], AMBER, {
        rot: [0, ry, 0],
        glow: 0.7,
      });
    // the main gate: dark door, lit lintel, hazard-edged ramp
    b.block(0.74, 0.28, 0.06, [0, 0.28, 1.17], GM_D, { bevel: 0.015 });
    b.box(0.62, 0.035, 0.02, [0, 0.44, 1.2], AMBER, { glow: 1 });
    b.box(0.82, 0.04, 0.38, [0, 0.12, 1.36], GM_L, { rot: [0.22, 0, 0] });
    for (const x of [-0.43, 0.43])
      b.box(0.06, 0.05, 0.38, [x, 0.125, 1.36], HAZ, { rot: [0.22, 0, 0] });
    b.block(0.3, 0.12, 0.2, [-0.75, 0.64, 0.55], GM_D, { bevel: 0.02 });
    b.block(0.24, 0.1, 0.3, [0.7, 0.63, 0.7], GM_D, { bevel: 0.02 });
    for (const x of [-1.38, 1.38])
      for (const z of [-1.38, 1.38]) light(b, [x, 0.15, z], 0.05);
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 1.1, 0],
      rotors: [],
      height: 2.0,
    };
  },

  "fab-plant": (t) => {
    const b = siteB();
    b.block(1.92, 0.12, 1.92, [0, 0.05, 0], GM_D, { taper: 0.03, bevel: 0.03 });
    b.block(1.7, 0.62, 1.3, [0, 0.41, -0.16], GM, { bevel: 0.04 });
    // sawtooth roof: glazed amber north lights, a team ridge cap on each tooth
    for (let i = 0; i < 3; i++) {
      const z = -0.66 + i * 0.44;
      b.box(1.66, 0.04, 0.46, [0, 0.82, z], GM_L, { rot: [-0.38, 0, 0] });
      b.box(1.5, 0.16, 0.02, [0, 0.82, z + 0.2], AMBER, { glow: 0.35 });
      b.box(1.68, 0.035, 0.07, [0, 0.905, z + 0.2], t.main);
    }
    b.block(1.04, 0.46, 0.05, [0, 0.34, 0.51], GM_D, { bevel: 0.012 });
    for (let i = 0; i < 3; i++)
      b.box(1.0, 0.05, 0.02, [0, 0.2 + i * 0.13, 0.54], t.main);
    b.box(1.22, 0.03, 0.42, [0, 0.12, 0.73], GM_L);
    for (let i = 0; i < 6; i++)
      b.box(
        0.1,
        0.034,
        0.08,
        [-0.5 + i * 0.2, 0.128, 0.9],
        i % 2 ? HAZ_D : HAZ,
      );
    light(b, [0.57, 0.6, 0.54], 0.05);
    light(b, [-0.57, 0.6, 0.54], 0.05);
    b.pairBlock(0.03, 0.24, 0.94, [0.86, 0.46, -0.16], t.main, { bevel: 0.01 });
    // chimney stack, glowing at the throat
    b.drum(0.13, 0.1, 0.86, 8, [0.62, 1.0, -0.62], GM_D, { bevel: 0.02 });
    b.drum(0.125, 0.12, 0.08, 8, [0.62, 1.32, -0.62], t.main, { bevel: 0.015 });
    b.cyl(0.07, 0.07, 0.02, 8, [0.62, 1.43, -0.62], EXHAUST, { glow: 0.9 });
    // gantry crane
    b.block(0.08, 0.5, 0.08, [-0.72, 1.0, 0.36], GM_D, { bevel: 0.015 });
    b.block(0.08, 0.08, 0.9, [-0.72, 1.24, 0.0], GM_D, { bevel: 0.015 });
    b.box(0.06, 0.12, 0.06, [-0.72, 1.15, -0.3], HAZ);
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 0.5, 0],
      rotors: [],
      height: 1.4,
    };
  },

  airpad: (t) => {
    const b = siteB();
    b.block(1.95, 0.14, 1.95, [0, 0.07, 0], GM_D, { taper: 0.02, bevel: 0.03 });
    b.cyl(0.8, 0.8, 0.03, 28, [0, 0.155, 0], GM);
    b.torus(0.64, 0.05, [0, 0.172, 0], t.main, {
      rot: [Math.PI / 2, 0, 0],
      seg: 28,
    });
    for (const x of [-0.16, 0.16])
      b.box(0.08, 0.012, 0.5, [x, 0.175, 0], 0xc9ced4);
    b.box(0.32, 0.012, 0.08, [0, 0.175, 0], 0xc9ced4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      light(b, [Math.cos(a) * 0.79, 0.175, Math.sin(a) * 0.79], 0.04);
    }
    for (const x of [-0.86, 0.86])
      for (const z of [-0.86, 0.86]) light(b, [x, 0.17, z], 0.06);
    // control tower
    b.block(0.36, 0.72, 0.36, [0.76, 0.5, -0.76], GM, { bevel: 0.03 });
    b.block(0.46, 0.2, 0.46, [0.76, 0.92, -0.76], GM_L, { bevel: 0.03 });
    b.box(0.48, 0.07, 0.48, [0.76, 0.94, -0.76], AMBER, { glow: 0.45 });
    b.block(0.5, 0.04, 0.5, [0.76, 1.04, -0.76], t.main, { bevel: 0.02 });
    b.cyl(0.012, 0.012, 0.3, 4, [0.86, 1.2, -0.86], GM_D);
    light(b, [0.86, 1.36, -0.86], 0.03);
    // fuel tanks, team-banded
    for (const z of [-0.5, -0.82]) {
      b.cyl(0.13, 0.13, 0.32, 10, [-0.8, 0.3, z], GM_L, {
        rot: [Math.PI / 2, 0, 0],
      });
      b.cyl(0.135, 0.135, 0.06, 10, [-0.8, 0.3, z], t.main, {
        rot: [Math.PI / 2, 0, 0],
      });
    }
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 0.4, 0],
      rotors: [],
      height: 1.1,
    };
  },

  "tech-lab": (t) => {
    const b = siteB();
    b.block(1.92, 0.12, 1.92, [0, 0.06, 0], GM_D, { taper: 0.03, bevel: 0.03 });
    b.drum(0.92, 0.84, 0.5, 8, [0, 0.37, 0], GM, {
      rot: [0, Math.PI / 8, 0],
      bevel: 0.03,
    });
    b.cyl(0.87, 0.87, 0.1, 8, [0, 0.5, 0], t.dark, {
      rot: [0, Math.PI / 8, 0],
    });
    b.drum(0.84, 0.7, 0.08, 8, [0, 0.66, 0], t.main, {
      rot: [0, Math.PI / 8, 0],
      bevel: 0.02,
    });
    b.sphere(0.48, [0, 0.66, 0], 0xff8a24, {
      glow: 1,
      w: 14,
      h: 6,
      phi: Math.PI / 2,
    });
    b.torus(0.5, 0.03, [0, 0.72, 0], GM_D, {
      rot: [Math.PI / 2, 0, 0],
      seg: 20,
    });
    b.torus(0.38, 0.025, [0, 0.95, 0], GM_D, {
      rot: [Math.PI / 2, 0, 0],
      seg: 18,
    });
    b.torus(0.48, 0.025, [0, 0.66, 0], GM_D, { seg: 20 });
    b.torus(0.48, 0.025, [0, 0.66, 0], GM_D, {
      rot: [0, Math.PI / 2, 0],
      seg: 20,
    });
    for (const [x, z] of [
      [0.68, 0.68],
      [-0.68, 0.68],
      [0.68, -0.68],
      [-0.68, -0.68],
    ] as [number, number][]) {
      b.cyl(0.035, 0.06, 0.95, 6, [x, 0.55, z], GM_L);
      b.cyl(0.05, 0.05, 0.08, 6, [x, 0.8, z], t.main);
      b.sphere(0.045, [x, 1.05, z], AMBER, { glow: 1, w: 6, h: 4 });
    }
    b.block(0.42, 0.3, 0.32, [0, 0.27, 0.86], GM_D, { bevel: 0.02 });
    b.block(0.36, 0.025, 0.22, [0, 0.43, 0.86], t.main, { bevel: 0.01 });
    b.box(0.32, 0.06, 0.02, [0, 0.33, 1.02], AMBER, { glow: 0.8 });
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 0.6, 0],
      rotors: [],
      height: 1.2,
    };
  },

  depot: (t) => {
    const b = siteB();
    b.block(1.92, 0.12, 1.92, [0, 0.06, 0], GM_D, { taper: 0.03, bevel: 0.03 });
    for (const x of [-0.46, 0.46]) {
      b.cyl(0.32, 0.32, 0.9, 14, [x, 0.57, -0.42], GM);
      b.cone(0.33, 0.24, 14, [x, 1.14, -0.42], GM_L);
      b.cyl(0.335, 0.335, 0.12, 14, [x, 0.78, -0.42], t.main);
      b.cyl(0.335, 0.335, 0.05, 14, [x, 0.3, -0.42], GM_D);
      light(b, [x, 1.27, -0.42], 0.04);
    }
    b.block(1.32, 0.32, 0.62, [0, 0.28, 0.46], GM, { bevel: 0.03 });
    b.box(1.12, 0.02, 0.42, [0, 0.445, 0.46], 0x121315);
    // scrap heaped in the bay
    const lumps: [number, number, number, number][] = [
      [-0.36, 0.4, 0.07, 0x8a6a3a],
      [-0.14, 0.52, 0.08, 0xb08a4a],
      [0.12, 0.42, 0.07, 0x6e5a40],
      [0.34, 0.54, 0.06, 0x9a7a44],
      [0.0, 0.46, 0.09, 0xc9a65a],
      [-0.3, 0.58, 0.05, 0x7a6448],
    ];
    lumps.forEach(([x, z, s, col], i) =>
      b.box(s * 2, s * 1.2, s * 1.8, [x, 0.44, z], col, {
        rot: [i * 0.5, i * 1.3, i * 0.3],
      }),
    );
    b.box(1.22, 0.05, 0.02, [0, 0.3, 0.775], t.main);
    for (let i = 0; i < 7; i++)
      b.box(
        0.16,
        0.03,
        0.03,
        [-0.54 + i * 0.18, 0.445, 0.77],
        i % 2 ? HAZ_D : HAZ,
      );
    b.block(0.18, 0.06, 0.74, [0, 0.66, 0.02], GM_D, {
      rot: [-0.5, 0, 0],
      bevel: 0.015,
    });
    light(b, [0.62, 0.47, 0.76], 0.05);
    light(b, [-0.62, 0.47, 0.76], 0.05);
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 0.5, 0],
      rotors: [],
      height: 1.25,
    };
  },

  turret: (t) => {
    const b = siteB();
    b.drum(0.46, 0.4, 0.22, 8, [0, 0.11, 0], GM_D, {
      rot: [0, Math.PI / 8, 0],
      bevel: 0.03,
    });
    b.cyl(0.415, 0.415, 0.06, 8, [0, 0.19, 0], t.main, {
      rot: [0, Math.PI / 8, 0],
    });
    b.drum(0.38, 0.3, 0.04, 8, [0, 0.235, 0], GM, {
      rot: [0, Math.PI / 8, 0],
      bevel: 0.015,
    });
    const hull = b.build();
    const h = partB();
    h.block(0.36, 0.17, 0.36, [0, 0.085, 0.03], GM, {
      taper: 0.2,
      bevel: 0.03,
    });
    h.block(0.18, 0.02, 0.18, [0, 0.175, 0.05], t.main, { bevel: 0.01 });
    for (const x of [-0.065, 0.065]) {
      h.tube(0.026, 0.4, 6, [x, 0.095, -0.3], BARREL);
      h.tube(0.037, 0.06, 6, [x, 0.095, -0.5], GM_D);
    }
    h.pairBlock(0.035, 0.09, 0.22, [0.19, 0.085, 0.04], t.main, {
      bevel: 0.01,
    });
    light(h, [0, 0.17, -0.1], 0.035);
    return {
      hull,
      turret: h.build(),
      mount: [0, 0.255, 0],
      muzzle: [0, 0.095, -0.54],
      rotors: [],
      height: 0.6,
    };
  },

  "sam-site": (t) => {
    const b = siteB();
    b.block(0.86, 0.18, 0.86, [0, 0.09, 0], GM_D, {
      taper: 0.06,
      bevel: 0.025,
    });
    for (const x of [-0.34, 0.34])
      for (const z of [-0.34, 0.34])
        b.block(0.14, 0.03, 0.14, [x, 0.19, z], t.main, { bevel: 0.01 });
    b.pair(0.03, 0.06, 0.4, [0.43, 0.1, 0], t.main);
    const hull = b.build();
    const h = partB();
    h.drum(0.25, 0.22, 0.08, 8, [0, 0.04, 0], GM, { bevel: 0.015 });
    h.pair(0.04, 0.22, 0.12, [0.21, 0.17, 0.02], GM_D);
    const pitch = 0.34;
    h.block(0.36, 0.2, 0.42, [0, 0.26, -0.02], GM, {
      rot: [pitch, 0, 0],
      bevel: 0.02,
    });
    h.pair(0.02, 0.1, 0.36, [0.185, 0.27, -0.02], t.main, {
      rot: [pitch, 0, 0],
    });
    h.box(0.3, 0.02, 0.26, [0, 0.364, 0.02], t.main, { rot: [pitch, 0, 0] });
    for (const x of [-0.11, 0, 0.11])
      for (const y of [0.21, 0.3]) {
        const base: Vec3 = [x, y, 0.12];
        barrel(h, base, 0.032, 0.42, pitch, WHITE);
        const tip = barrelTip(base, 0.42, pitch);
        h.cone(
          0.032,
          0.07,
          6,
          [
            tip[0],
            tip[1] + Math.sin(pitch) * 0.035,
            tip[2] - Math.cos(pitch) * 0.035,
          ],
          0xc8402e,
          {
            rot: [pitch - Math.PI / 2, 0, 0],
          },
        );
      }
    return {
      hull,
      turret: h.build(),
      mount: [0, 0.18, 0],
      muzzle: barrelTip([0, 0.26, 0.12], 0.5, pitch),
      rotors: [],
      height: 0.65,
    };
  },

  radar: (t) => {
    const b = siteB();
    b.block(0.82, 0.2, 0.82, [0, 0.1, 0], GM_D, { taper: 0.08, bevel: 0.025 });
    for (const x of [-0.32, 0.32])
      for (const z of [-0.32, 0.32])
        b.block(0.14, 0.03, 0.14, [x, 0.21, z], t.main, { bevel: 0.01 });
    b.pair(0.05, 0.05, 0.6, [0.4, 0.17, 0], t.main);
    b.box(0.6, 0.05, 0.05, [0, 0.17, 0.4], t.main);
    const hull = b.build();
    const h = partB();
    h.drum(0.08, 0.05, 0.42, 6, [0, 0.21, 0], GM, { bevel: 0.01 });
    h.sphere(0.42, [0, 0.655, -0.29], GM_L, {
      w: 14,
      h: 4,
      phi: 0.95,
      rot: [Math.PI / 2 + 0.38, 0, 0],
    });
    h.torus(0.34, 0.03, [0, 0.565, -0.064], t.main, {
      rot: [0.38, 0, 0],
      seg: 18,
    });
    h.tube(0.012, 0.3, 4, [0, 0.62, -0.2], GM_D, { rot: [0.38, 0, 0] });
    h.sphere(0.03, [0, 0.676, -0.343], AMBER, { glow: 1, w: 6, h: 4 });
    return {
      hull,
      turret: h.build(),
      mount: [0, 0.2, 0],
      muzzle: [0, 0.5, 0],
      rotors: [],
      height: 0.95,
    };
  },

  "assembly-bay": (t) => {
    // a robot works: an open assembly floor under a team gantry, a half-built robot on its cradle
    // (welding arms at it), finished robots charging in lit alcoves along the parts hall behind
    const f: Faction = teamFaction(t);
    const b = siteB();
    b.block(1.92, 0.12, 1.92, [0, 0.06, 0], GM_D, { taper: 0.03, bevel: 0.03 });
    b.box(1.7, 0.02, 1.0, [0, 0.125, 0.3], 0x3a3e44);
    // the parts hall along the north side
    b.block(1.78, 0.6, 0.5, [0, 0.42, -0.66], GM, { bevel: 0.04 });
    b.block(1.82, 0.05, 0.56, [0, 0.745, -0.66], GM_L, { bevel: 0.02 });
    b.block(1.66, 0.03, 0.16, [0, 0.78, -0.72], t.main, {
      bevel: 0.012,
      edge: 1.4,
    });
    for (const x of [-0.55, 0, 0.55])
      b.block(0.22, 0.05, 0.14, [x, 0.79, -0.52], GM_D, { bevel: 0.015 });
    b.pairBlock(0.03, 0.3, 0.5, [0.895, 0.42, -0.66], t.main, { bevel: 0.01 });
    // charging alcoves: amber-lit recesses, a finished trooper on each pad, facing out
    const bot = botStatic("trooper", f);
    for (const i of [-1, 0, 1]) {
      const x = i * 0.5;
      b.box(0.34, 0.5, 0.03, [x, 0.4, -0.4], 0x17191c);
      b.box(0.26, 0.03, 0.02, [x, 0.62, -0.385], AMBER, { glow: 1 });
      b.pair(0.03, 0.52, 0.05, [0.185, 0.4, -0.39], t.main);
      b.block(0.32, 0.03, 0.16, [x, 0.14, -0.31], GM_L, { bevel: 0.01 });
      b.torus(0.09, 0.012, [x, 0.158, -0.31], AMBER, {
        rot: [Math.PI / 2, 0, 0],
        seg: 12,
        glow: 0.8,
      });
      b.addBuilt(bot, [x, 0.155, -0.31], {
        rot: [0, Math.PI + i * 0.12, 0],
        scale: [1.1, 1.1, 1.1],
      });
    }
    // the line: a belt running east-west, hazard-edged, with spare legs and an arm riding it
    b.box(1.66, 0.05, 0.3, [0, 0.15, 0.2], 0x1c1e21);
    for (let i = 0; i < 12; i++) {
      const x = -0.77 + i * 0.14;
      b.box(0.07, 0.054, 0.025, [x, 0.152, 0.04], i % 2 ? HAZ_D : HAZ);
      b.box(0.07, 0.054, 0.025, [x, 0.152, 0.36], i % 2 ? HAZ : HAZ_D);
    }
    for (const x of [-0.6, -0.36, 0.38, 0.62])
      b.box(0.012, 0.004, 0.26, [x, 0.177, 0.2], GM);
    const legsGeo = botStatic("trooper", f, [J.thighL, J.shinL]);
    b.addBuilt(legsGeo, [0.5, 0.31, 0.2], {
      rot: [Math.PI / 2, 0.3, 0],
      scale: [1.3, 1.3, 1.3],
    });
    b.addBuilt(legsGeo, [0.68, 0.31, 0.16], {
      rot: [Math.PI / 2, -0.2, 0],
      scale: [1.3, 1.3, 1.3],
    });
    const armGeo = botStatic("trooper", f, [J.armR]);
    b.addBuilt(armGeo, [-0.42, 0.62, 0.22], {
      rot: [0, 0, Math.PI / 2],
      scale: [1.3, 1.3, 1.3],
    });
    // the cradle and its half-built robot: torso, head and one arm, legs not on yet
    b.drum(0.17, 0.13, 0.12, 8, [0, 0.235, 0.2], GM_L, { bevel: 0.02 });
    b.pair(0.03, 0.2, 0.05, [0.14, 0.38, 0.2], GM_D);
    const half = botStatic("trooper", f, [J.hips, J.torso, J.head, J.armL]);
    b.addBuilt(half, [0, 0.3 - 0.145 * 1.42 * 1.8, 0.2], {
      rot: [0, Math.PI - 0.35, 0],
      scale: [1.8, 1.8, 1.8],
    });
    // the gantry over it: team beam with hazard underside, two welding arms reaching down
    b.pairBlock(0.08, 0.86, 0.08, [0.7, 0.55, 0.2], GM_D, { bevel: 0.015 });
    b.block(1.5, 0.08, 0.11, [0, 1.0, 0.2], t.main, {
      bevel: 0.015,
      edge: 1.4,
    });
    for (let i = 0; i < 8; i++)
      b.box(
        0.1,
        0.012,
        0.115,
        [-0.63 + i * 0.18, 0.955, 0.2],
        i % 2 ? HAZ_D : HAZ,
      );
    for (const sx of [-1, 1]) {
      b.drum(0.05, 0.045, 0.06, 8, [sx * 0.3, 0.93, 0.2], GM_L, {
        bevel: 0.01,
      });
      b.box(0.04, 0.3, 0.04, [sx * 0.26, 0.79, 0.2], GM, {
        rot: [0, 0, sx * 0.35],
      });
      b.box(0.034, 0.22, 0.034, [sx * 0.17, 0.6, 0.2], GM_D, {
        rot: [0, 0, -sx * 0.7],
      });
      b.cone(0.022, 0.05, 6, [sx * 0.1, 0.53, 0.2], GM_D, {
        rot: [0, 0, -sx * 2.2],
      });
      b.sphere(0.02, [sx * 0.08, 0.515, 0.2], AMBER, { glow: 1, w: 6, h: 4 });
    }
    // the roll-out pad on the apron, where finished squads step off: a team ring, amber lamps, a painted arrow
    b.cyl(0.3, 0.32, 0.03, 16, [-0.3, 0.14, 0.66], GM_L);
    b.torus(0.26, 0.026, [-0.3, 0.158, 0.66], t.main, {
      rot: [Math.PI / 2, 0, 0],
      seg: 18,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      light(
        b,
        [-0.3 + Math.cos(a) * 0.3, 0.16, 0.66 + Math.sin(a) * 0.3],
        0.03,
      );
    }
    b.prism(
      [
        [-0.3, 0.8],
        [-0.4, 0.64],
        [-0.34, 0.64],
        [-0.34, 0.52],
        [-0.26, 0.52],
        [-0.26, 0.64],
        [-0.2, 0.64],
      ],
      0.01,
      [0, 0.155, 0],
      HAZ,
    );
    // a parts bin in the south-east corner, a mast and beacon in the south-west
    b.block(0.32, 0.16, 0.24, [0.66, 0.2, 0.74], GM, { bevel: 0.02 });
    b.box(0.28, 0.02, 0.2, [0.66, 0.285, 0.74], 0x121315);
    for (const [x, z] of [
      [0.6, 0.7],
      [0.72, 0.78],
      [0.66, 0.74],
    ] as [number, number][])
      b.box(0.06, 0.04, 0.05, [x, 0.3, z], GM_L, { rot: [0.3, x * 4, 0.2] });
    b.cyl(0.02, 0.035, 0.7, 6, [-0.82, 0.47, 0.82], GM_D);
    b.cyl(0.04, 0.04, 0.05, 6, [-0.82, 0.8, 0.82], t.main);
    b.sphere(0.045, [-0.82, 0.86, 0.82], AMBER, { glow: 1, w: 6, h: 4 });
    for (let i = 0; i < 7; i++)
      b.box(
        0.16,
        0.03,
        0.03,
        [-0.54 + i * 0.18, 0.135, 0.93],
        i % 2 ? HAZ_D : HAZ,
      );
    light(b, [0.88, 0.15, 0.88], 0.05);
    light(b, [-0.88, 0.15, -0.88], 0.05);
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 0.6, 0.2],
      rotors: [],
      height: 1.1,
    };
  },

  gantry: (t) => {
    // where a Goliath is built: a 3×3 assembly pad, open front and back (it walks out toward the back of
    // its base), a cradle in the middle between two lattice scaffold towers whose welding arms reach in
    // over it, a luffing crane on the east tower, floor lights down the cradle, armour plates racked on the apron
    const b = siteB();
    gantryPad(b);
    gantryCradle(b, t);
    for (const sx of [-1, 1]) gantryTower(b, t, sx);
    gantryCrane(b);
    gantryStores(b, t);
    return {
      hull: b.build(),
      mount: [0, 0, 0],
      muzzle: [0, 1.4, 0],
      rotors: [],
      parts: gantryParts(t),
      height: 3.3,
    };
  },
};

function hazardRow(
  b: ModelBuilder,
  n: number,
  size: Vec3,
  at: (i: number) => Vec3,
  rot?: Vec3,
): void {
  for (let i = 0; i < n; i++)
    b.box(...size, at(i), i % 2 ? HAZ_D : HAZ, rot ? { rot } : undefined);
}

function gantryPad(b: ModelBuilder): void {
  b.block(2.9, 0.14, 2.9, [0, 0.07, 0], GM_D, { taper: 0.02, bevel: 0.04 });
  b.box(2.3, 0.02, 2.82, [0, 0.145, 0], 0x3a3e44);
  for (const z of [-1.36, 1.36])
    hazardRow(b, 11, [0.2, 0.03, 0.08], (i) => [-1.0 + i * 0.2, 0.16, z]);
}

/** The cradle: a plinth, its deck, the foot clamps, team bands down its sides. */
function gantryCradle(b: ModelBuilder, t: Team): void {
  b.block(1.56, 0.12, 1.36, [0, 0.2, 0], GM_L, { bevel: 0.03, edge: 1.35 });
  b.block(1.36, 0.03, 1.16, [0, 0.27, 0], GM, { bevel: 0.01 });
  for (const x of [-0.4, 0.4]) {
    b.block(0.52, 0.07, 0.8, [x, 0.3, -0.06], GM_D, { bevel: 0.02 });
    for (const z of [-0.36, 0.24])
      b.box(0.08, 0.06, 0.08, [x + 0.24, 0.33, z], HAZ);
  }
  b.pairBlock(0.05, 0.07, 1.36, [0.8, 0.22, 0], t.main, {
    bevel: 0.012,
    edge: 1.4,
  });
}

/** A scaffold tower: posts, rails, braces, two walkways with hazard edges, a team cap, footings. */
function gantryTower(b: ModelBuilder, t: Team, sx: number): void {
  const xi = sx * 1.2;
  const xo = sx * 1.4;
  b.block(0.38, 0.22, 1.92, [sx * 1.3, 0.25, 0], GM, { bevel: 0.03 });
  for (const x of [xi, xo])
    for (const z of [-0.85, 0.85]) b.box(0.07, 2.9, 0.07, [x, 1.6, z], GM_D);
  for (let k = 0; k < 5; k++) gantryRails(b, sx, k);
  for (const y of [1.3, 2.4]) {
    b.block(0.36, 0.04, 1.8, [sx * 1.3, y, 0], GM_L, { bevel: 0.01 });
    hazardRow(
      b,
      9,
      [0.2, 0.03, 0.03],
      (i) => [xi + sx * 0.02, y + 0.03, -0.8 + i * 0.2],
      [0, Math.PI / 2, 0],
    );
  }
  b.block(0.36, 0.12, 1.86, [sx * 1.3, 3.1, 0], t.main, {
    bevel: 0.03,
    edge: 1.45,
  });
  b.pairBlock(0.38, 0.05, 0.05, [sx * 1.3, 3.0, 0.93], GM_D);
  for (const z of [-0.88, 0.88])
    b.box(0.07, 0.06, 0.07, [xo, 3.2, z], 0x2a2410);
  b.box(0.04, 0.5, 0.04, [xi, 0.55, -0.4], AMBER, { glow: 0.6 });
}

/** One storey of a tower's rails, cross-braced zig-zagging up the outer face below the top. */
function gantryRails(b: ModelBuilder, sx: number, k: number): void {
  const xi = sx * 1.2;
  const xo = sx * 1.4;
  const y = 0.75 + k * 0.55;
  for (const x of [xi, xo]) b.box(0.05, 0.05, 1.7, [x, y, 0], GM);
  for (const z of [-0.85, 0.85]) b.box(0.25, 0.05, 0.05, [sx * 1.3, y, z], GM);
  if (k < 4)
    b.box(0.035, 0.035, 1.78, [xo, y + 0.27, 0], GM_D, {
      rot: [k % 2 ? 0.32 : -0.32, 0, 0],
    });
}

/** The crane's mast and cab on the east tower's north end. */
function gantryCrane(b: ModelBuilder): void {
  b.block(0.16, 0.6, 0.16, [1.3, 3.45, -0.72], GM_D, { bevel: 0.02 });
  b.block(0.26, 0.18, 0.26, [1.3, 3.7, -0.72], HAZ, { bevel: 0.03 });
  b.box(0.2, 0.08, 0.02, [1.3, 3.72, -0.86], AMBER, { glow: 0.6 });
}

/** Armour plates waiting on a rack in the north-east corner, spare parts crated in the south-west. */
function gantryStores(b: ModelBuilder, t: Team): void {
  b.block(0.5, 0.06, 0.34, [0.95, 0.2, -1.12], GM_D, { bevel: 0.01 });
  for (let i = 0; i < 3; i++)
    b.block(
      0.42,
      0.05,
      0.3,
      [0.95, 0.26 + i * 0.06, -1.12],
      i === 2 ? t.main : GM,
      { rot: [0, 0.08 * i, 0], bevel: 0.012, edge: 1.35 },
    );
  b.block(0.36, 0.24, 0.3, [-0.95, 0.27, 1.1], GM, { bevel: 0.02 });
  b.box(0.37, 0.05, 0.31, [-0.95, 0.3, 1.1], HAZ);
  light(b, [1.38, 0.17, 1.38], 0.05);
  light(b, [-1.38, 0.17, -1.38], 0.05);
}

/** The gantry's moving parts and the Goliath it builds, stage by stage. */
function gantryParts(t: Team): NonNullable<ModelDef["parts"]> {
  const parts: NonNullable<ModelDef["parts"]> = {
    armL: { geo: gantryArm(t, -1), at: [-1.2, 3.02, 0] },
    armR: { geo: gantryArm(t, 1), at: [1.2, 3.02, 0] },
    jib: { geo: gantryJib(), at: [1.3, 3.84, -0.72] },
    cable: { geo: gantryCable(), at: [0, 0, -1], parent: "jib" },
    hook: { geo: gantryHook(), at: [0, -1, -1], parent: "jib" },
    plate: { geo: gantryPlate(t), at: [0, 0, 0], parent: "hook" },
    lightsOn: { geo: gantryLamps(true), at: [0, 0, 0] },
    lightsOff: { geo: gantryLamps(false), at: [0, 0, 0] },
    blink: { geo: gantryBlink(), at: [0, 0, 0] },
  };
  const f = teamFaction(t);
  const m = goliathOnCradle(f);
  for (let i = 0; i < GANTRY_STAGES.length; i++)
    parts[`stage${i}`] = {
      geo: gantryStage(f, i).clone().applyMatrix4(m),
      at: [0, 0.285, 0],
    };
  return parts;
}

/** A welding arm, pivoting on a tower top: in over the cradle, swung clear along the tower for a rollout. */
function gantryArm(t: Team, sx: number): THREE.BufferGeometry {
  const a = partB();
  a.drum(0.09, 0.08, 0.1, 8, [0, 0, 0], GM_L, { bevel: 0.015 });
  a.block(0.72, 0.09, 0.12, [-sx * 0.38, 0, 0], GM, { bevel: 0.02 });
  a.block(0.6, 0.02, 0.1, [-sx * 0.38, 0.055, 0], t.main, { bevel: 0.008 });
  hazardRow(a, 4, [0.12, 0.014, 0.125], (i) => [
    -sx * (0.16 + i * 0.15),
    -0.05,
    0,
  ]);
  a.box(0.07, 0.34, 0.07, [-sx * 0.7, -0.2, 0], GM_D);
  a.cone(0.035, 0.08, 6, [-sx * 0.7, -0.41, 0], GM_D, {
    rot: [Math.PI, 0, 0],
  });
  a.sphere(0.022, [-sx * 0.7, -0.45, 0], AMBER, { glow: 1, w: 6, h: 4 });
  return a.build();
}

/** The crane's jib, luffing on the mast. */
function gantryJib(): THREE.BufferGeometry {
  const jib = partB();
  jib.box(0.1, 0.1, 1.7, [0, 0, -0.85], GM_D);
  hazardRow(jib, 8, [0.11, 0.11, 0.1], (i) => [0, 0, -0.15 - i * 0.2]);
  jib.block(0.2, 0.16, 0.26, [0, 0, 0.24], GM, { bevel: 0.02 });
  light(jib, [0, 0.07, -1.68], 0.03);
  return jib.build();
}

/** The trolley's cable: a unit length, stretched. */
function gantryCable(): THREE.BufferGeometry {
  const cable = partB();
  cable.box(0.015, 1, 0.015, [0, -0.5, 0], TRACK);
  return cable.build();
}

function gantryHook(): THREE.BufferGeometry {
  const hook = partB();
  hook.block(0.12, 0.08, 0.1, [0, -0.04, 0], GM_D, { bevel: 0.01 });
  hook.box(0.03, 0.08, 0.03, [0, -0.12, 0], HAZ);
  return hook.build();
}

/** The armour plate the hook carries. */
function gantryPlate(t: Team): THREE.BufferGeometry {
  const plate = partB();
  plate.block(0.46, 0.05, 0.32, [0, -0.2, 0], GM, {
    bevel: 0.012,
    edge: 1.35,
  });
  plate.box(0.3, 0.012, 0.08, [0, -0.17, 0], t.main);
  for (const x of [-0.18, 0.18])
    plate.box(0.008, 0.16, 0.008, [x * 0.5, -0.1, 0], TRACK, {
      rot: [0, 0, x],
    });
  return plate.build();
}

/** Floor lights down the cradle, lit or dark: the glow is baked. */
function gantryLamps(lit: boolean): THREE.BufferGeometry {
  const l = partB();
  for (const sx of [-1, 1])
    for (let i = 0; i < 7; i++)
      l.box(
        0.06,
        0.02,
        0.1,
        [sx * 0.92, 0.16, -1.2 + i * 0.4],
        lit ? AMBER : 0x3a3020,
        lit ? { glow: 1 } : {},
      );
  return l.build();
}

/** The towers' blinking beacons and the crane's. */
function gantryBlink(): THREE.BufferGeometry {
  const blink = partB();
  for (const sx of [-1, 1])
    for (const z of [-0.88, 0.88])
      blink.box(0.075, 0.065, 0.075, [sx * 1.4, 3.2, z], 0xffb347, {
        glow: 1,
      });
  blink.sphere(0.04, [1.3, 3.83, -0.72], 0xff5a3a, { glow: 1, w: 6, h: 4 });
  return blink.build();
}

/** The Goliath on the cradle at its size on the map, facing toward the back of its side's base. */
function goliathOnCradle(f: Faction): THREE.Matrix4 {
  const s = unitScale("goliath");
  return new THREE.Matrix4().compose(
    new THREE.Vector3(),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, WALK_OUT_YAW[f], 0)),
    new THREE.Vector3(s, s, s),
  );
}

/** Which way a finished Goliath walks out: blue's south, red's north, green's west, purple's east. */
const WALK_OUT_YAW: Record<Faction, number> = {
  blue: Math.PI,
  red: 0,
  green: Math.PI / 2,
  purple: -Math.PI / 2,
};
