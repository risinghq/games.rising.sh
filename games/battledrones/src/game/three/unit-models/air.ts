import type { Section, Vec3 } from "../builder";
import {
  GM,
  GM_D,
  GM_L,
  AMBER,
  WHITE,
  GLASS,
  partB,
  light,
  rotorGeo,
  sided,
  nozzle,
  missile,
  type Team,
  type ModelDef,
} from "../model-kit";

export function waspModel(t: Team): ModelDef {
  const b = partB();
  b.tube(0.06, 0.46, 6, [0, 0, 0.02], GM, { scale: [1, 1, 0.8] });
  b.cone(0.06, 0.14, 6, [0, 0, -0.27], GM_L, { rot: [-Math.PI / 2, 0, 0] });
  b.sphere(0.035, [0, 0.04, -0.14], AMBER, {
    glow: 0.6,
    w: 6,
    h: 4,
    scale: [1, 0.6, 1.6],
  });
  b.block(0.045, 0.03, 0.22, [0, 0.048, 0.07], GM_L, { bevel: 0.01 });
  for (const s of [1, -1]) {
    b.prism(
      [
        [s * 0.04, 0.06],
        [s * 0.36, -0.08],
        [s * 0.38, 0.01],
        [s * 0.06, 0.16],
      ],
      0.025,
      [0, -0.012, 0],
      GM_D,
    );
    // outer wing panels in team colour
    b.prism(
      [
        [s * 0.17, 0.0],
        [s * 0.36, -0.08],
        [s * 0.38, 0.01],
        [s * 0.19, 0.1],
      ],
      0.012,
      [0, 0.013, 0],
      t.main,
    );
    b.tube(0.032, 0.2, 6, [s * 0.19, -0.04, -0.02], WHITE);
    b.cone(0.032, 0.05, 6, [s * 0.19, -0.04, -0.145], 0xc84a3a, {
      rot: [-Math.PI / 2, 0, 0],
    });
    light(b, [s * 0.37, 0.02, -0.03], 0.022);
  }
  b.torus(0.085, 0.02, [0, 0.03, 0.27], t.main, { seg: 12 });
  b.cyl(0.06, 0.06, 0.01, 8, [0, 0.03, 0.28], AMBER, {
    glow: 1,
    rot: [Math.PI / 2, 0, 0],
  });
  b.box(0.015, 0.1, 0.1, [0, 0.08, 0.2], t.main);
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, -0.04, -0.22],
    rotors: [
      {
        geo: rotorGeo(0.075, "z"),
        at: [0, 0.03, 0.265],
        axis: "z",
        speed: 50,
      },
    ],
    height: 0.15,
  };
}

export function raptorModel(t: Team): ModelDef {
  // a twin-boom interceptor: a short cockpit pod between two engine booms, a straight wing
  // across all three, a team tailplane bridging the booms' tails, a missile under each wing
  const b = partB();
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
  b.sphere(0.042, [0, 0.06, -0.26], GLASS, {
    glow: 0.45,
    w: 8,
    h: 5,
    scale: [1, 0.65, 2.2],
  });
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
  const wing: [number, number][] = [
    [0, -0.08],
    [0.5, -0.04],
    [0.52, 0.05],
    [0, 0.1],
  ];
  b.prism(
    [...wing, ...sided(wing, -1).slice(1, -1)],
    0.024,
    [0, -0.03, 0],
    GM_D,
  );
  for (const s of [1, -1]) {
    // team panels on the outer wings
    b.prism(
      sided(
        [
          [0.27, -0.065],
          [0.49, -0.035],
          [0.505, 0.04],
          [0.27, 0.075],
        ],
        s,
      ),
      0.01,
      [0, -0.008, 0],
      t.main,
    );
    // a boom: intake at the front, a team stripe along its top, a glowing nozzle, a fin over its tail
    const x = s * 0.22;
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
    light(b, [s * 0.515, -0.02, 0], 0.022);
  }
  b.block(0.48, 0.02, 0.09, [0, 0.03, 0.37], t.main, { bevel: 0.008 });
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, -0.03, -0.5],
    rotors: [],
    height: 0.15,
  };
}

export function hornetModel(t: Team): ModelDef {
  // an armoured airship: a big slow envelope banded in team colour, cruciform tail fins, a bomb
  // gondola slung underneath and two pusher props on outriggers (no lift rotors: it isn't a drone)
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
  const spine = [-0.5, -0.36, -0.15, 0.05, 0.25, 0.42, 0.54].map(
    (z): Section => {
      const top = Y + RY * r(z) + 0.004;
      return [z, 0.03, top, top - 0.03];
    },
  );
  b.fuselage(spine, [0, 0, 0], t.main, { chamfer: 0.008, edge: 1.3 });
  b.sphere(0.05, [0, Y, -L + 0.02], GM_D, { w: 8, h: 5 });
  light(b, [0, Y, -L - 0.03], 0.024);
  // cruciform tail fins: up, down and out to both sides
  const fin: [number, number][] = [
    [0.1, 0.4],
    [0.3, 0.56],
    [0.3, 0.68],
    [0.02, 0.64],
  ];
  b.prism(fin, 0.014, [0.007, Y, 0], t.main, { rot: [0, 0, Math.PI / 2] });
  b.prism(fin, 0.014, [-0.007, Y, 0], t.main, { rot: [0, 0, -Math.PI / 2] });
  for (const s of [1, -1]) {
    b.prism(sided(fin, s), 0.014, [0, Y - 0.007, 0], t.main);
    light(b, [s * 0.3, Y, 0.62], 0.02);
  }
  // the bomb gondola: amber windows down its sides, bombs racked underneath
  b.block(0.13, 0.07, 0.34, [0, Y - RY - 0.02, 0], GM_D, { bevel: 0.015 });
  b.pair(0.004, 0.018, 0.24, [0.066, Y - RY - 0.01, 0], AMBER, { glow: 0.7 });
  for (const z of [-0.1, 0, 0.1]) {
    b.tube(0.022, 0.1, 8, [0, Y - RY - 0.075, z], GM_D);
    b.sphere(0.022, [0, Y - RY - 0.075, z - 0.05], t.main, { w: 6, h: 4 });
  }
  // two engine pods on outriggers, pusher props behind them
  const props: Vec3[] = [];
  for (const s of [1, -1]) {
    const x = s * 0.35;
    const y = Y - 0.07;
    b.box(0.14, 0.016, 0.05, [s * 0.27, y, 0.14], GM_D);
    b.tube(0.042, 0.17, 8, [x, y, 0.14], GM);
    b.tube(0.045, 0.03, 8, [x, y, 0.08], t.main);
    b.cone(0.03, 0.04, 6, [x, y, 0.24], GM_D, { rot: [Math.PI / 2, 0, 0] });
    props.push([x, y, 0.262]);
  }
  const rg = rotorGeo(0.075, "z");
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, Y - RY - 0.08, 0],
    height: 0.3,
    rotors: props.map((at, i) => ({
      geo: rg,
      at,
      axis: "z" as const,
      speed: i ? -26 : 26,
    })),
  };
}
