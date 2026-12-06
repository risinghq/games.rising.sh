import type { Design } from "../parts";
import type { Vec3 } from "../../../src/game/three/builder";
import { GM, GM_D, AMBER } from "../../../src/game/three/model-kit";
import {
  EXHAUST,
  GLASS,
  partB,
  light,
  nozzle,
  canopy,
  bomb,
  propGeo,
  mirror,
} from "../parts";

// ------------------------------------------------------- Hornet (heavy bomber) candidates ---
export const HORNET_DESIGNS: Design[] = [
  {
    kind: "hornet",
    id: "fortress",
    name: "H1 · Flying fortress",
    blurb:
      "Long glazed-nose fuselage, a broad straight wing with four engine nacelles, bombs slung between them",
    make: (t) => {
      const b = partB();
      b.fuselage(
        [
          [-0.52, 0.02, 0.03, -0.03],
          [-0.45, 0.07, 0.065, -0.07],
          [-0.32, 0.1, 0.085, -0.085],
          [0.22, 0.1, 0.085, -0.08],
          [0.5, 0.035, 0.055, -0.01],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.035, edge: 1.35 },
      );
      b.sphere(0.06, [0, -0.005, -0.465], GLASS, {
        glow: 0.45,
        w: 8,
        h: 5,
        scale: [1, 0.9, 1.1],
      });
      canopy(b, [0, 0.085, -0.3], 0.045, 1.8);
      b.fuselage(
        [
          [-0.2, 0.03, 0.098, 0.08],
          [0.42, 0.02, 0.07, 0.05],
        ],
        [0, 0, 0],
        t.main,
        { chamfer: 0.008 },
      );
      const half: [number, number][] = [
        [0.0, -0.13],
        [0.76, -0.05],
        [0.76, 0.04],
        [0.0, 0.11],
      ];
      b.prism(
        [...half, ...mirror(half).slice(1, -1)],
        0.028,
        [0, -0.04, 0],
        GM_D,
      );
      for (const s of [1, -1]) {
        const top: [number, number][] = [
          [0.1, -0.11],
          [0.75, -0.04],
          [0.75, 0.03],
          [0.1, 0.095],
        ];
        b.prism(s > 0 ? top : mirror(top), 0.012, [0, -0.014, 0], GM);
        const panel: [number, number][] = [
          [0.12, -0.095],
          [0.745, -0.038],
          [0.745, 0.028],
          [0.12, 0.085],
        ];
        b.prism(s > 0 ? panel : mirror(panel), 0.01, [0, -0.004, 0], t.main);
        for (const x of [0.25, 0.47]) {
          b.fuselage(
            [
              [-0.21, 0.03, 0.03, -0.03],
              [-0.18, 0.048, 0.045, -0.05],
              [0.06, 0.048, 0.045, -0.05],
              [0.12, 0.034, 0.035, -0.035],
            ],
            [s * x, -0.03, 0],
            GM,
            { chamfer: 0.02, edge: 1.35 },
          );
          b.tube(0.03, 0.01, 8, [s * x, -0.03, -0.215], 0x15171a);
          nozzle(b, [s * x, -0.03, 0.12], 0.03);
        }
        bomb(b, [s * 0.36, -0.085, 0.0], t);
        const tail: [number, number][] = [
          [0.0, 0.38],
          [0.27, 0.45],
          [0.27, 0.51],
          [0.0, 0.5],
        ];
        b.prism(s > 0 ? tail : mirror(tail), 0.012, [0, 0.0, 0], t.main);
        light(b, [s * 0.765, -0.02, 0.0], 0.024);
      }
      b.prism(
        [
          [0, 0.28],
          [0, 0.5],
          [0.17, 0.53],
          [0.17, 0.44],
        ],
        0.014,
        [0.007, 0.05, 0],
        GM,
        { rot: [0, 0, Math.PI / 2] },
      );
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.1, 0.0],
        rotors: [],
        height: 0.2,
      };
    },
  },
  {
    kind: "hornet",
    id: "wing",
    name: "H2 · Flying wing",
    blurb:
      "A wide stealth-bomber boomerang with a sawtooth trailing edge, dorsal intakes and big team wing panels",
    make: (t) => {
      const b = partB();
      const half: [number, number][] = [
        [0, -0.4],
        [0.76, 0.13],
        [0.75, 0.19],
        [0.5, 0.31],
        [0.34, 0.2],
        [0.17, 0.31],
        [0, 0.22],
      ];
      const outline = [...half, ...mirror(half).slice(1, -1)];
      b.prism(outline, 0.03, [0, -0.04, 0], GM_D);
      b.prism(outline, 0.012, [0, -0.012, 0], GM, { scale: [0.975, 1, 0.95] });
      for (const s of [1, -1]) {
        const panel: [number, number][] = [
          [0.3, -0.155],
          [0.68, 0.105],
          [0.68, 0.17],
          [0.5, 0.27],
          [0.36, 0.18],
          [0.3, 0.14],
        ];
        b.prism(s > 0 ? panel : mirror(panel), 0.01, [0, -0.002, 0], t.main);
        b.block(0.08, 0.035, 0.12, [s * 0.12, 0.06, -0.04], GM_D, {
          bevel: 0.01,
        });
        b.box(0.06, 0.02, 0.012, [s * 0.12, 0.065, -0.1], 0x15171a);
        b.box(0.1, 0.014, 0.025, [s * 0.1, 0.004, 0.255], EXHAUST, { glow: 1 });
        light(b, [s * 0.76, -0.01, 0.16], 0.024);
      }
      b.fuselage(
        [
          [-0.38, 0.03, 0.0, -0.03],
          [-0.3, 0.1, 0.05, -0.05],
          [-0.1, 0.2, 0.08, -0.055],
          [0.1, 0.2, 0.07, -0.05],
          [0.24, 0.1, 0.03, -0.03],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.04, edge: 1.35 },
      );
      b.sphere(0.06, [0, 0.05, -0.24], GLASS, {
        glow: 0.45,
        w: 8,
        h: 5,
        scale: [1.5, 0.5, 0.8],
      });
      b.prism(
        [
          [0, -0.15],
          [0.06, -0.06],
          [0.06, -0.03],
          [0, -0.1],
          [-0.06, -0.03],
          [-0.06, -0.06],
        ],
        0.008,
        [0, 0.083, 0],
        t.main,
      );
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.06, 0.05],
        rotors: [],
        height: 0.15,
      };
    },
  },
  {
    kind: "hornet",
    id: "airship",
    name: "H3 · Armoured airship",
    blurb:
      "A big slow armoured envelope with team bands, cruciform tail fins, a bomb gondola and two pusher props",
    make: (t) => {
      const b = partB();
      const L = 0.62;
      const RX = 0.25;
      const RY = 0.21;
      const Y = 0.05;
      const r = (z: number) => Math.sqrt(Math.max(0, 1 - (z / L) ** 2));
      b.sphere(1, [0, Y, 0], GM, {
        w: 16,
        h: 12,
        scale: [RX, L, RY],
        rot: [Math.PI / 2, 0, 0],
      });
      // armour bands round it (team fore and aft, dark ribs between), a team stripe along the spine
      for (const [z, hex, w] of [
        [-0.36, t.main, 1.8],
        [-0.12, GM_D, 0.8],
        [0.12, GM_D, 0.8],
        [0.36, t.main, 1.8],
      ] as [number, number, number][])
        b.torus(RX * r(z) + 0.004, 0.012, [0, Y, z], hex, {
          seg: 18,
          scale: [1, RY / RX, w],
        });
      const spine = [-0.5, -0.36, -0.15, 0.05, 0.25, 0.42, 0.54].map((z) => {
        const top = Y + RY * r(z) + 0.004;
        return [z, 0.03, top, top - 0.03] as [number, number, number, number];
      });
      b.fuselage(spine, [0, 0, 0], t.main, { chamfer: 0.008, edge: 1.3 });
      b.sphere(0.05, [0, Y, -L + 0.02], GM_D, { w: 8, h: 5 });
      light(b, [0, Y, -L - 0.03], 0.024);
      // cruciform tail fins
      const fin: [number, number][] = [
        [0.1, 0.4],
        [0.3, 0.56],
        [0.3, 0.68],
        [0.06, 0.64],
      ];
      b.prism(fin, 0.014, [0.007, Y, 0], t.main, { rot: [0, 0, Math.PI / 2] });
      b.prism(fin, 0.014, [-0.007, Y, 0], t.main, {
        rot: [0, 0, -Math.PI / 2],
      });
      for (const s of [1, -1]) {
        b.prism(s > 0 ? fin : mirror(fin), 0.014, [0, Y - 0.007, 0], t.main);
        light(b, [s * 0.3, Y, 0.62], 0.02);
      }
      // the bomb gondola: amber windows, bombs racked underneath
      b.block(0.13, 0.07, 0.34, [0, Y - RY - 0.02, 0.0], GM_D, {
        bevel: 0.015,
      });
      b.pair(0.004, 0.018, 0.24, [0.066, Y - RY - 0.01, 0.0], AMBER, {
        glow: 0.7,
      });
      for (const z of [-0.1, 0.0, 0.1])
        bomb(b, [0, Y - RY - 0.075, z], t, 0.022);
      // two engine pods on outriggers with pusher props
      const props: Vec3[] = [];
      for (const s of [1, -1]) {
        b.box(0.14, 0.016, 0.05, [s * 0.27, Y - 0.07, 0.14], GM_D);
        b.tube(0.042, 0.17, 8, [s * 0.35, Y - 0.07, 0.14], GM);
        b.tube(0.045, 0.03, 8, [s * 0.35, Y - 0.07, 0.08], t.main);
        b.cone(0.03, 0.04, 6, [s * 0.35, Y - 0.07, 0.24], GM_D, {
          rot: [Math.PI / 2, 0, 0],
        });
        props.push([s * 0.35, Y - 0.07, 0.262]);
      }
      const pg = propGeo(0.075, 3);
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, Y - RY - 0.08, 0],
        height: 0.3,
        rotors: props.map((at, i) => ({
          geo: pg,
          at,
          axis: "z" as const,
          speed: i ? -26 : 26,
        })),
      };
    },
  },
];
