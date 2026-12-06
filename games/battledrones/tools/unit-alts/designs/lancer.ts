import type { Design } from "../parts";
import * as THREE from "three";
import type { Vec3 } from "../../../src/game/three/builder";
import {
  GM,
  GM_D,
  GM_L,
  AMBER,
  TRACK,
} from "../../../src/game/three/model-kit";
import {
  EXHAUST,
  partB,
  hullB,
  light,
  lance,
  skirt,
  octo,
  propGeo,
} from "../parts";

// ------------------------------------------------ Lancer (hover laser tank) candidates ---
export const LANCER_DESIGNS: Design[] = [
  {
    kind: "lancer",
    id: "gravtank",
    name: "L1 · Skirted grav-tank",
    blurb:
      "A real tank hull on a dark armoured skirt, lift glow leaking out under it, a long coiled laser lance",
    make: (t) => {
      const b = hullB();
      // the lift field: an amber rim just proud of the skirt's foot; the skirt; the hull on it
      skirt(b, 0.66, 0.97, 0.022, 0, [0, 0.03, 0.0], AMBER, 1);
      skirt(b, 0.58, 0.88, 0.09, 0.04, [0, 0.08, 0], TRACK);
      b.block(0.56, 0.13, 0.82, [0, 0.19, 0.02], GM, {
        taper: 0.14,
        bevel: 0.035,
      });
      b.block(0.46, 0.05, 0.16, [0, 0.19, -0.38], GM_D, {
        rot: [0.5, 0, 0],
        bevel: 0.015,
      });
      // team deck plates either side of the turret and across the back (not fenders: it has no tracks)
      b.pairBlock(0.1, 0.02, 0.5, [0.15, 0.265, 0.02], t.main, {
        bevel: 0.008,
      });
      b.block(0.3, 0.02, 0.1, [0, 0.265, 0.34], t.main, { bevel: 0.008 });
      // engine grilles glowing at the back, lift vents along the flanks
      for (const s of [1, -1]) {
        b.box(0.11, 0.04, 0.012, [s * 0.12, 0.19, 0.434], EXHAUST, { glow: 1 });
        for (const z of [-0.2, 0.0, 0.2])
          b.box(0.012, 0.025, 0.08, [s * 0.282, 0.19, z], 0x15171a);
      }
      light(b, [0.15, 0.2, -0.47]);
      light(b, [-0.15, 0.2, -0.47]);
      const tu = partB();
      tu.drum(0.17, 0.13, 0.09, 6, [0, 0.045, 0.02], GM, { bevel: 0.02 });
      tu.drum(0.11, 0.09, 0.025, 6, [0, 0.1, 0.04], t.main, { bevel: 0.01 });
      lance(tu, 0.05, -0.1, 0.46);
      tu.pairBlock(0.03, 0.06, 0.1, [0.09, 0.06, 0.13], GM_D, { bevel: 0.008 });
      light(tu, [-0.08, 0.1, -0.05], 0.022);
      return {
        hull: b.build(),
        turret: tu.build(),
        mount: [0, 0.255, 0.04],
        muzzle: [0, 0.05, -0.6],
        rotors: [],
        height: 0.45,
      };
    },
  },
  {
    kind: "lancer",
    id: "twinpod",
    name: "L2 · Twin-pod hover tank",
    blurb:
      "A rounded slab of a hull slung between two big lift-engine pods, each glowing underneath",
    make: (t) => {
      const b = hullB();
      skirt(b, 0.42, 0.84, 0.07, 0.12, [0, 0.075, 0], TRACK);
      b.fuselage(
        [
          [-0.48, 0.13, 0.2, 0.08],
          [-0.38, 0.2, 0.25, 0.07],
          [-0.1, 0.22, 0.28, 0.07],
          [0.3, 0.21, 0.27, 0.08],
          [0.43, 0.17, 0.24, 0.1],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.05, edge: 1.35 },
      );
      b.block(0.3, 0.05, 0.12, [0, 0.24, -0.4], GM_D, {
        rot: [0.45, 0, 0],
        bevel: 0.012,
      });
      b.block(0.22, 0.02, 0.16, [0, 0.285, 0.26], t.main, { bevel: 0.008 });
      for (const s of [1, -1]) {
        const x = s * 0.33;
        b.block(0.14, 0.06, 0.18, [s * 0.235, 0.19, 0.1], GM_D, {
          bevel: 0.012,
        });
        // the pod: an intake at the front, a team band along the top, a glowing nozzle, a lift vent under it
        b.fuselage(
          [
            [-0.13, 0.07, 0.25, 0.11],
            [-0.07, 0.1, 0.28, 0.08],
            [0.25, 0.1, 0.28, 0.08],
            [0.34, 0.075, 0.26, 0.1],
          ],
          [x, 0, 0],
          GM,
          { chamfer: 0.04, edge: 1.35 },
        );
        b.fuselage(
          [
            [-0.05, 0.05, 0.296, 0.27],
            [0.25, 0.05, 0.296, 0.27],
          ],
          [x, 0, 0],
          t.main,
          { chamfer: 0.012, edge: 1.35 },
        );
        b.box(0.11, 0.07, 0.012, [x, 0.18, -0.135], 0x15171a);
        b.box(0.12, 0.08, 0.012, [x, 0.18, 0.345], EXHAUST, { glow: 0.9 });
        b.cyl(0.085, 0.085, 0.012, 10, [x, 0.074, 0.1], AMBER, { glow: 1 });
        light(b, [x + s * 0.1, 0.2, -0.06], 0.022);
      }
      const tu = partB();
      tu.block(0.26, 0.075, 0.26, [0, 0.0375, 0.02], GM, {
        taper: 0.2,
        bevel: 0.02,
      });
      tu.block(0.14, 0.02, 0.14, [0, 0.083, 0.04], t.main, { bevel: 0.008 });
      lance(tu, 0.04, -0.1, 0.42);
      return {
        hull: b.build(),
        turret: tu.build(),
        mount: [0, 0.28, -0.1],
        muzzle: [0, 0.04, -0.56],
        rotors: [],
        height: 0.45,
      };
    },
  },
  {
    kind: "lancer",
    id: "hovercraft",
    name: "L3 · Hovercraft",
    blurb:
      "A fat black inflated skirt all round a flat deck, twin ducted props at the stern, the lance turret up front",
    make: (t) => {
      const b = hullB();
      const hw = 0.27;
      const hd = 0.44;
      const rc = 0.13;
      const tr = 0.058;
      const y = 0.065;
      // the inflated skirt: a fat black bumper round the whole craft
      for (const s of [1, -1]) {
        b.tube(tr, 2 * (hd - rc), 8, [s * hw, y, 0], TRACK);
        b.cyl(tr, tr, 2 * (hw - rc), 8, [0, y, s * hd], TRACK, {
          rot: [0, 0, Math.PI / 2],
        });
      }
      for (const [sx, sz, a] of [
        [1, 1, 0],
        [-1, 1, Math.PI / 2],
        [-1, -1, Math.PI],
        [1, -1, Math.PI * 1.5],
      ] as [number, number, number][])
        b.add(
          new THREE.TorusGeometry(rc, tr, 6, 6, Math.PI / 2),
          [sx * (hw - rc), y, sz * (hd - rc)],
          TRACK,
          { rot: [Math.PI / 2, 0, a] },
        );
      // the deck and a low armoured cabin, team gunwales, a sloped bow
      b.prism(octo(0.26, 0.26, 0.43, 0.12), 0.06, [0, 0.07, 0], GM);
      b.block(0.32, 0.09, 0.46, [0, 0.175, -0.04], GM, {
        taper: 0.15,
        bevel: 0.03,
      });
      b.block(0.3, 0.035, 0.12, [0, 0.15, -0.33], GM_D, {
        rot: [0.45, 0, 0],
        bevel: 0.012,
      });
      b.pairBlock(0.05, 0.02, 0.56, [0.215, 0.14, 0.0], t.main, {
        bevel: 0.008,
      });
      light(b, [0.12, 0.16, -0.4]);
      light(b, [-0.12, 0.16, -0.4]);
      // twin ducted props at the stern, rudders behind them
      const props: Vec3[] = [];
      for (const s of [1, -1]) {
        const x = s * 0.135;
        b.box(0.03, 0.12, 0.06, [x, 0.18, 0.34], GM_D);
        b.torus(0.105, 0.024, [x, 0.285, 0.34], t.main, {
          seg: 16,
          scale: [1, 1, 2.4],
        });
        b.cyl(0.02, 0.02, 0.05, 6, [x, 0.285, 0.34], GM_L, {
          rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.012, 0.16, 0.06, [x, 0.285, 0.43], GM_D);
        props.push([x, 0.285, 0.34]);
      }
      const tu = partB();
      tu.drum(0.13, 0.1, 0.075, 6, [0, 0.0375, 0.02], GM, { bevel: 0.015 });
      tu.drum(0.08, 0.065, 0.02, 6, [0, 0.085, 0.04], t.main, { bevel: 0.008 });
      lance(tu, 0.04, -0.08, 0.4);
      const pg = propGeo(0.09, 3);
      return {
        hull: b.build(),
        turret: tu.build(),
        mount: [0, 0.22, -0.1],
        muzzle: [0, 0.04, -0.52],
        height: 0.45,
        rotors: props.map((at, i) => ({
          geo: pg,
          at,
          axis: "z" as const,
          speed: i ? -30 : 30,
        })),
      };
    },
  },
];
