import type { Design } from "../parts";
import { GM, GM_D, GM_L } from "../../../src/game/three/model-kit";
import { partB, light, missile, nozzle, canopy, mirror } from "../parts";

// ------------------------------------------------------ Raptor (interceptor) candidates ---
export const RAPTOR_DESIGNS: Design[] = [
  {
    kind: "raptor",
    id: "berkut",
    name: "A · Forward-swept",
    blurb:
      "Wings sweep forward from the tail, canards at the nose, twin canted fins",
    make: (t) => {
      const b = partB();
      b.fuselage(
        [
          [-0.56, 0.008, 0.0, -0.02],
          [-0.44, 0.042, 0.035, -0.035],
          [-0.26, 0.068, 0.05, -0.048],
          [0.0, 0.098, 0.05, -0.05],
          [0.3, 0.105, 0.042, -0.042],
          [0.43, 0.09, 0.03, -0.035],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.025, edge: 1.35 },
      );
      b.fuselage(
        [
          [-0.2, 0.026, 0.06, 0.04],
          [0.32, 0.026, 0.06, 0.04],
        ],
        [0, 0, 0],
        t.main,
        { chamfer: 0.008, edge: 1.4 },
      );
      canopy(b, [0, 0.055, -0.3]);
      // intakes under the canards
      b.pairBlock(0.05, 0.06, 0.16, [0.085, -0.02, -0.1], GM_D, {
        bevel: 0.012,
      });
      for (const s of [1, -1]) {
        // canards, team colour
        const can: [number, number][] = [
          [0.06, -0.27],
          [0.2, -0.2],
          [0.2, -0.165],
          [0.06, -0.15],
        ];
        b.prism(s > 0 ? can : mirror(can), 0.014, [0, 0.0, 0], t.main);
        // the forward-swept wing: dark underskin, gunmetal top, a team panel over most of it
        const wing: [number, number][] = [
          [0.08, 0.06],
          [0.47, -0.12],
          [0.49, -0.03],
          [0.09, 0.38],
        ];
        const top: [number, number][] = [
          [0.09, 0.075],
          [0.46, -0.105],
          [0.475, -0.04],
          [0.1, 0.355],
        ];
        const panel: [number, number][] = [
          [0.11, 0.1],
          [0.45, -0.09],
          [0.465, -0.048],
          [0.12, 0.33],
        ];
        b.prism(s > 0 ? wing : mirror(wing), 0.026, [0, -0.04, 0], GM_D);
        b.prism(s > 0 ? top : mirror(top), 0.012, [0, -0.016, 0], GM);
        b.prism(s > 0 ? panel : mirror(panel), 0.01, [0, -0.006, 0], t.main);
        // small tailplanes
        const tail: [number, number][] = [
          [0.09, 0.33],
          [0.24, 0.41],
          [0.24, 0.46],
          [0.09, 0.45],
        ];
        b.prism(s > 0 ? tail : mirror(tail), 0.012, [0, -0.02, 0], GM);
        // twin fins, canted out
        b.prism(
          [
            [0, 0.24],
            [0, 0.44],
            [0.13, 0.46],
            [0.13, 0.38],
          ],
          0.012,
          [s * 0.07, 0.04, 0],
          t.main,
          { rot: [0, 0, Math.PI / 2 - s * 0.35] },
        );
        missile(b, [s * 0.49, -0.04, -0.06], 0.24, t);
        nozzle(b, [s * 0.05, 0, 0.44], 0.04);
        light(b, [s * 0.47, -0.02, -0.13], 0.022);
      }
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.03, -0.5],
        rotors: [],
        height: 0.15,
      };
    },
  },
  {
    kind: "raptor",
    id: "lightning",
    name: "B · Twin-boom",
    blurb:
      "Short pod between two engine booms, straight wing, tailplane bridging the booms",
    make: (t) => {
      const b = partB();
      // the central pod
      b.fuselage(
        [
          [-0.5, 0.01, 0.0, -0.02],
          [-0.4, 0.05, 0.04, -0.04],
          [-0.24, 0.075, 0.06, -0.05],
          [0.05, 0.08, 0.055, -0.05],
          [0.2, 0.05, 0.03, -0.03],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.025, edge: 1.35 },
      );
      canopy(b, [0, 0.06, -0.26], 0.042, 2.2);
      b.fuselage(
        [
          [-0.12, 0.03, 0.066, 0.05],
          [0.15, 0.02, 0.045, 0.03],
        ],
        [0, 0, 0],
        t.main,
        { chamfer: 0.008 },
      );
      nozzle(b, [0, 0, 0.21], 0.035);
      // the straight wing across everything, team panels outboard of the booms
      const wing: [number, number][] = [
        [0.0, -0.08],
        [0.5, -0.04],
        [0.52, 0.05],
        [0.0, 0.1],
      ];
      b.prism(
        [...wing, ...mirror(wing).slice(1, -1)],
        0.024,
        [0, -0.03, 0],
        GM_D,
      );
      for (const s of [1, -1]) {
        const top: [number, number][] = [
          [0.27, -0.065],
          [0.49, -0.035],
          [0.505, 0.04],
          [0.27, 0.075],
        ];
        b.prism(s > 0 ? top : mirror(top), 0.01, [0, -0.008, 0], t.main);
        const x = s * 0.22;
        // the boom: intake at the front, nozzle at the back
        b.fuselage(
          [
            [-0.34, 0.035, 0.03, -0.035],
            [-0.26, 0.05, 0.045, -0.05],
            [0.2, 0.05, 0.045, -0.045],
            [0.42, 0.032, 0.03, -0.03],
          ],
          [x, 0, 0],
          GM,
          { chamfer: 0.02, edge: 1.35 },
        );
        b.tube(0.03, 0.02, 8, [x, 0, -0.345], 0x15171a);
        b.fuselage(
          [
            [-0.22, 0.016, 0.054, 0.04],
            [0.3, 0.014, 0.046, 0.03],
          ],
          [x, 0, 0],
          t.main,
          { chamfer: 0.006 },
        );
        nozzle(b, [x, 0, 0.43], 0.03);
        // fin on each boom
        b.prism(
          [
            [0, 0.28],
            [0, 0.42],
            [0.13, 0.44],
            [0.13, 0.37],
          ],
          0.012,
          [x - 0.006, 0.03, 0],
          t.main,
          { rot: [0, 0, Math.PI / 2] },
        );
        missile(b, [s * 0.38, -0.055, -0.02], 0.2, t);
        light(b, [s * 0.515, -0.02, 0.0], 0.022);
      }
      // the tailplane bridging the booms
      b.block(0.48, 0.02, 0.09, [0, 0.03, 0.37], t.main, { bevel: 0.008 });
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.03, -0.5],
        rotors: [],
        height: 0.15,
      };
    },
  },
  {
    kind: "raptor",
    id: "pincer",
    name: "C · Pincer",
    blurb:
      "Two long missile prongs reach forward past a set-back cockpit: an open, forked nose",
    make: (t) => {
      const b = partB();
      // the body, set back between the prongs
      b.fuselage(
        [
          [-0.26, 0.03, 0.03, -0.02],
          [-0.16, 0.08, 0.06, -0.045],
          [0.1, 0.11, 0.065, -0.05],
          [0.34, 0.1, 0.05, -0.045],
          [0.44, 0.08, 0.035, -0.035],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.03, edge: 1.35 },
      );
      canopy(b, [0, 0.065, -0.12], 0.045, 2.0);
      b.fuselage(
        [
          [0.0, 0.03, 0.074, 0.05],
          [0.36, 0.024, 0.06, 0.04],
        ],
        [0, 0, 0],
        t.main,
        { chamfer: 0.008 },
      );
      for (const s of [1, -1]) {
        const x = s * 0.2;
        // a prong: a slim armoured boom out to a gun tip, a team stripe down its top
        b.fuselage(
          [
            [-0.6, 0.012, 0.012, -0.012],
            [-0.52, 0.032, 0.03, -0.03],
            [-0.2, 0.042, 0.04, -0.04],
            [0.22, 0.045, 0.04, -0.04],
            [0.32, 0.03, 0.03, -0.03],
          ],
          [x, 0, 0],
          GM,
          { chamfer: 0.016, edge: 1.35 },
        );
        b.fuselage(
          [
            [-0.5, 0.018, 0.05, 0.03],
            [0.2, 0.02, 0.05, 0.03],
          ],
          [x, 0, 0],
          t.main,
          { chamfer: 0.006, edge: 1.4 },
        );
        light(b, [x, 0.0, -0.61], 0.02);
        // the yoke from body to prong, and a missile slung inside each prong
        b.block(0.13, 0.04, 0.2, [s * 0.13, -0.005, 0.06], GM_D, {
          bevel: 0.01,
        });
        missile(b, [s * 0.145, -0.035, -0.32], 0.24, t);
        // swept wings outboard, team tops
        const wing: [number, number][] = [
          [0.22, -0.02],
          [0.45, 0.2],
          [0.45, 0.28],
          [0.22, 0.24],
        ];
        b.prism(s > 0 ? wing : mirror(wing), 0.022, [0, -0.035, 0], GM_D);
        const top: [number, number][] = [
          [0.24, 0.02],
          [0.44, 0.21],
          [0.44, 0.265],
          [0.24, 0.225],
        ];
        b.prism(s > 0 ? top : mirror(top), 0.01, [0, -0.015, 0], t.main);
        light(b, [s * 0.455, -0.01, 0.25], 0.022);
        // twin fins at the body's tail, nozzles under them
        b.prism(
          [
            [0, 0.22],
            [0, 0.42],
            [0.12, 0.44],
            [0.12, 0.36],
          ],
          0.012,
          [s * 0.06, 0.04, 0],
          GM,
          { rot: [0, 0, Math.PI / 2 - s * 0.3] },
        );
        nozzle(b, [s * 0.045, 0, 0.45], 0.036);
      }
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.03, -0.6],
        rotors: [],
        height: 0.15,
      };
    },
  },
  {
    kind: "raptor",
    id: "ring",
    name: "D · Ring-wing",
    blurb:
      "Needle fuselage, canards up front, a big team-coloured ring wing round the engines",
    make: (t) => {
      const b = partB();
      b.fuselage(
        [
          [-0.6, 0.008, 0.0, -0.02],
          [-0.46, 0.04, 0.032, -0.035],
          [-0.25, 0.062, 0.048, -0.048],
          [0.15, 0.075, 0.05, -0.05],
          [0.4, 0.06, 0.04, -0.04],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.025, edge: 1.35 },
      );
      canopy(b, [0, 0.05, -0.32]);
      for (const s of [1, -1]) {
        const can: [number, number][] = [
          [0.05, -0.3],
          [0.18, -0.2],
          [0.18, -0.16],
          [0.05, -0.17],
        ];
        b.prism(s > 0 ? can : mirror(can), 0.014, [0, -0.005, 0], GM_L);
        nozzle(b, [s * 0.035, 0, 0.42], 0.03);
      }
      // the ring: four struts out from the fuselage, a team band round its leading edge
      const rz = 0.25;
      const R = 0.3;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        b.box(
          R,
          0.014,
          0.12,
          [(Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, rz + 0.02],
          GM_D,
          { rot: [0, 0, a] },
        );
        missile(
          b,
          [Math.cos(a) * (R + 0.035), Math.sin(a) * (R + 0.035), rz - 0.02],
          0.2,
          t,
          0.016,
        );
      }
      b.torus(R, 0.026, [0, 0, rz], t.main, { seg: 28, scale: [1, 1, 3.6] });
      b.torus(R + 0.006, 0.024, [0, 0, rz + 0.075], GM_D, {
        seg: 28,
        scale: [1, 1, 0.9],
      });
      light(b, [0, R + 0.03, rz], 0.024);
      light(b, [R + 0.03, 0, rz], 0.022);
      light(b, [-R - 0.03, 0, rz], 0.022);
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.03, -0.55],
        rotors: [],
        height: 0.3,
      };
    },
  },
  {
    kind: "raptor",
    id: "eagle",
    name: "E · Swept + tailplanes",
    blurb:
      "Classic air-superiority jet: slim swept wings, separate tailplanes, twin team fins",
    make: (t) => {
      const b = partB();
      b.fuselage(
        [
          [-0.56, 0.008, 0.0, -0.02],
          [-0.44, 0.045, 0.035, -0.035],
          [-0.26, 0.065, 0.05, -0.045],
          [-0.12, 0.12, 0.045, -0.05],
          [0.3, 0.12, 0.04, -0.045],
          [0.44, 0.1, 0.03, -0.035],
        ],
        [0, 0, 0],
        GM,
        { chamfer: 0.025, edge: 1.35 },
      );
      canopy(b, [0, 0.055, -0.3]);
      b.fuselage(
        [
          [-0.18, 0.024, 0.056, 0.04],
          [0.3, 0.024, 0.05, 0.035],
        ],
        [0, 0, 0],
        GM_L,
        { chamfer: 0.008 },
      );
      for (const s of [1, -1]) {
        const wing: [number, number][] = [
          [0.1, -0.12],
          [0.46, 0.13],
          [0.46, 0.2],
          [0.1, 0.17],
        ];
        b.prism(s > 0 ? wing : mirror(wing), 0.022, [0, -0.035, 0], GM_D);
        const top: [number, number][] = [
          [0.13, -0.08],
          [0.45, 0.145],
          [0.45, 0.19],
          [0.13, 0.155],
        ];
        b.prism(s > 0 ? top : mirror(top), 0.01, [0, -0.015, 0], t.main);
        const tail: [number, number][] = [
          [0.1, 0.27],
          [0.27, 0.4],
          [0.27, 0.46],
          [0.1, 0.45],
        ];
        b.prism(s > 0 ? tail : mirror(tail), 0.014, [0, -0.03, 0], GM);
        b.prism(
          [
            [0, 0.22],
            [0, 0.42],
            [0.15, 0.44],
            [0.15, 0.35],
          ],
          0.012,
          [s * 0.1, 0.035, 0],
          t.main,
          { rot: [0, 0, Math.PI / 2 - s * 0.2] },
        );
        missile(b, [s * 0.47, -0.035, 0.12], 0.22, t);
        missile(b, [s * 0.3, -0.06, 0.06], 0.2, t);
        nozzle(b, [s * 0.055, 0, 0.45], 0.042);
        light(b, [s * 0.465, -0.01, 0.2], 0.022);
      }
      return {
        hull: b.build(),
        mount: [0, 0, 0],
        muzzle: [0, -0.03, -0.5],
        rotors: [],
        height: 0.15,
      };
    },
  },
];
