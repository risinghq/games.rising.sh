import type { Vec3 } from "../builder";
import {
  GM,
  GM_D,
  GM_L,
  AMBER,
  HAZ,
  HAZ_D,
  GLASS,
  EXHAUST,
  partB,
  light,
  rotorGeo,
  CONDOR_BAY,
  type Team,
  type ModelDef,
} from "../model-kit";

export function condorModel(t: Team): ModelDef {
  // a ducted-fan dropship: an armoured nose under an amber canopy, an open-roofed troop bay
  // amidships (you can see who's riding), lift fans on short wing pylons, and a tail boom out to
  // a V-tail over the rear ramp
  const b = partB();
  const B = CONDOR_BAY;
  // half-widths of the hull down its length: widest at the wing roots, tapering to nose and tail
  const W0 = 0.212;
  const W1 = 0.216;
  const W2 = 0.2;
  const W3 = 0.17;
  // the nose: armour tapering to a blunt point, a team chevron on top, a sensor ball under the chin
  b.fuselage(
    [
      [-0.75, 0.024, -0.088, -0.116],
      [-0.712, 0.07, -0.052, -0.152],
      [-0.64, 0.124, -0.024, -0.182],
      [-0.54, 0.166, -0.006, -0.196],
      [-0.43, 0.196, 0.006, -0.2],
      [B.z0 + 0.01, W0, 0.012, -0.2],
    ],
    [0, 0, 0],
    GM,
    { chamfer: 0.035, belly: 0.06 },
  );
  for (const sx of [-1, 1])
    b.prism(
      [
        [0, -0.072],
        [sx * 0.062, 0.0],
        [sx * 0.062, 0.03],
        [0, -0.04],
      ],
      0.008,
      [0, -0.03, -0.645],
      t.main,
      { rot: [-0.3, 0, 0] },
    );
  b.sphere(0.03, [0, -0.19, -0.56], GM_D, { w: 6, h: 4 });
  light(b, [0, -0.1, -0.75], 0.022);
  // the canopy: amber-tinted glass on a dark sill, a reflection along its brow, faired in behind
  b.fuselage(
    [
      [-0.6, 0.06, -0.012, -0.03],
      [-0.55, 0.112, 0.012, -0.02],
      [-0.45, 0.13, 0.026, -0.01],
      [-0.36, 0.13, 0.03, -0.005],
    ],
    [0, 0, 0],
    GM_D,
    { chamfer: 0.03 },
  );
  b.fuselage(
    [
      [-0.585, 0.035, -0.006, -0.03],
      [-0.54, 0.092, 0.036, -0.015],
      [-0.46, 0.114, 0.064, 0.0],
      [-0.37, 0.116, 0.072, 0.005],
    ],
    [0, 0, 0],
    GLASS,
    { chamfer: 0.05, glow: 0.3, edge: 1.15 },
  );
  b.fuselage(
    [
      [-0.52, 0.013, 0.048, 0.034],
      [-0.46, 0.013, 0.067, 0.052],
      [-0.385, 0.013, 0.075, 0.06],
    ],
    [-0.034, 0, 0],
    0xffd9a0,
    { chamfer: 0.005, glow: 0.5 },
  );
  b.fuselage(
    [
      [-0.375, 0.12, 0.074, 0.0],
      [B.z0 + 0.01, 0.11, 0.04, 0.0],
    ],
    [0, 0, 0],
    GM,
    { chamfer: 0.04, edge: 1.35 },
  );
  // the bay: a tub under an open roof — dark deck with aisle lamps, benches down both walls, team gunwales
  b.fuselage(
    [
      [B.z0 - 0.01, W0, B.floor, -0.2],
      [-0.12, W1, B.floor, -0.2],
      [B.z1, W2, B.floor, -0.194],
      [B.ramp - 0.05, W3, B.floor, -0.175],
      [B.ramp, B.rampW / 2 + 0.012, B.floor, -0.15],
    ],
    [0, 0, 0],
    GM,
    { chamfer: 0.035, belly: 0.05 },
  );
  const zr = (B.z0 + B.ramp) / 2;
  const zc = (B.z0 + B.z1) / 2;
  b.box(B.w, 0.012, B.ramp - B.z0, [0, B.floor + 0.004, zr], 0x25282c);
  for (let z = B.z0 + 0.05; z < B.ramp - 0.03; z += 0.075)
    b.box(0.012, 0.004, 0.035, [0, B.floor + 0.012, z], AMBER, { glow: 0.8 });
  const iw = B.w / 2;
  for (const sx of [-1, 1]) {
    // walls straight inside (narrowing under the hump to the ramp), following the hull outside
    const wall: [number, number][] = [
      [iw, B.z0],
      [W0, B.z0],
      [W1, -0.12],
      [W2, B.z1],
      [W3, B.ramp - 0.05],
      [B.rampW / 2 + 0.012, B.ramp],
      [B.rampW / 2, B.ramp],
      [iw, B.z1 - 0.02],
    ];
    b.prism(
      wall.map(([x, z]) => [sx * x, z]),
      B.wall - B.floor,
      [0, B.floor, 0],
      GM,
    );
    const rim: [number, number][] = [
      [iw - 0.002, B.z0],
      [W0 + 0.003, B.z0],
      [W1 + 0.003, -0.12],
      [W2 + 0.002, B.z1 + 0.012],
      [iw - 0.002, B.z1 + 0.012],
    ];
    b.prism(
      rim.map(([x, z]) => [sx * x, z]),
      0.014,
      [0, B.wall - 0.002, 0],
      t.main,
    );
    b.box(
      0.034,
      B.bench - B.floor,
      B.z1 - B.z0 - 0.02,
      [sx * (iw - 0.017), (B.bench + B.floor) / 2, zc],
      GM_L,
    );
    for (const z of [B.z0 + 0.05, zc, B.z1 - 0.04])
      light(b, [sx * (iw - 0.004), B.wall - 0.02, z], 0.014);
  }
  // the hump over the ramp sweeping up into the tail boom, a team spine stripe along both, a beacon
  b.fuselage(
    [
      [B.z1, W2 + 0.002, 0.034, B.wall - 0.004],
      [B.z1 + 0.08, 0.172, 0.06, -0.002],
      [B.ramp + 0.012, B.rampW / 2 + 0.006, 0.07, 0.014],
    ],
    [0, 0, 0],
    GM,
    { chamfer: 0.03, edge: 1.35 },
  );
  b.fuselage(
    [
      [B.ramp, 0.1, 0.07, 0.022],
      [0.5, 0.058, 0.074, 0.036],
      [0.64, 0.034, 0.077, 0.05],
    ],
    [0, 0, 0],
    GM,
    { chamfer: 0.02 },
  );
  b.fuselage(
    [
      [B.z1 + 0.03, 0.038, 0.048, 0.03],
      [B.z1 + 0.08, 0.038, 0.064, 0.05],
      [B.ramp + 0.012, 0.03, 0.074, 0.06],
      [0.5, 0.021, 0.078, 0.064],
      [0.6, 0.014, 0.08, 0.066],
    ],
    [0, 0, 0],
    t.main,
    { chamfer: 0.008, edge: 1.4 },
  );
  light(b, [0, 0.08, B.ramp - 0.03], 0.018);
  // exhausts either side of the boom's root
  for (const sx of [-1, 1]) {
    b.tube(0.022, 0.05, 8, [sx * 0.085, 0.04, B.ramp + 0.01], GM_D);
    b.cyl(0.016, 0.016, 0.004, 8, [sx * 0.085, 0.04, B.ramp + 0.036], EXHAUST, {
      rot: [Math.PI / 2, 0, 0],
      glow: 0.9,
    });
  }
  // the V-tail: swept team fins, lamps at their tips
  for (const sx of [-1, 1]) {
    b.prism(
      [
        [0, 0.51],
        [0.11, 0.6],
        [0.11, 0.65],
        [0, 0.645],
      ],
      0.012,
      [sx * 0.022, 0.07, 0],
      t.main,
      { rot: [0, 0, Math.PI / 2 - sx * 0.65] },
    );
    light(
      b,
      [
        sx * (0.022 + 0.11 * Math.sin(0.65)),
        0.07 + 0.11 * Math.cos(0.65),
        0.628,
      ],
      0.018,
    );
  }
  // short wings out to the lift fans: team panels on top
  const fans: Vec3[] = [];
  const fz = -0.08;
  for (const sx of [-1, 1]) {
    b.prism(
      [
        [sx * (W1 - 0.01), fz - 0.1],
        [sx * 0.32, fz - 0.065],
        [sx * 0.32, fz + 0.07],
        [sx * (W1 - 0.01), fz + 0.1],
      ],
      0.034,
      [0, -0.085, 0],
      GM,
    );
    b.prism(
      [
        [sx * (W1 + 0.005), fz - 0.08],
        [sx * 0.31, fz - 0.052],
        [sx * 0.31, fz + 0.055],
        [sx * (W1 + 0.005), fz + 0.08],
      ],
      0.008,
      [0, -0.052, 0],
      t.main,
    );
    const x = sx * 0.45;
    b.drum(0.158, 0.148, 0.08, 16, [x, -0.07, fz], GM, { bevel: 0.016 });
    b.cyl(0.124, 0.124, 0.006, 16, [x, -0.028, fz], GM_L);
    b.torus(0.142, 0.024, [x, -0.026, fz], t.main, {
      rot: [Math.PI / 2, 0, 0],
      seg: 20,
    });
    b.torus(0.05, 0.009, [x, -0.024, fz], AMBER, {
      rot: [Math.PI / 2, 0, 0],
      seg: 10,
      glow: 0.9,
    });
    b.cyl(0.03, 0.034, 0.03, 8, [x, -0.016, fz], GM_D);
    b.box(0.26, 0.01, 0.016, [x, -0.022, fz], GM_D);
    light(b, [x + sx * 0.162, -0.06, fz], 0.024);
    fans.push([x, -0.008, fz]);
  }
  // landing struts
  for (const [x, z] of [
    [0, -0.52],
    [0.15, 0.1],
    [-0.15, 0.1],
  ] as [number, number][]) {
    b.box(0.016, 0.07, 0.016, [x, -0.225, z], GM_D);
    b.box(0.04, 0.012, 0.06, [x, -0.262, z], GM_D);
  }
  const hull = b.build();
  // the ramp, hinged at the deck's rear edge: closed it stands up under the hump (hazard chevrons
  // outside); dropped, its tread faces up between hazard-striped rails, lamps at its lip
  const L = B.wall + 0.02 - B.floor;
  const rw = B.rampW;
  const r = partB();
  r.box(rw - 0.004, L, 0.02, [0, L / 2, 0], GM);
  for (let i = 0; i < 3; i++)
    r.box(
      0.035,
      L * 0.86,
      0.006,
      [-0.066 + i * 0.066, L / 2, 0.012],
      i % 2 ? HAZ_D : HAZ,
    );
  for (let i = 0; i < 4; i++)
    r.box(rw - 0.08, 0.006, 0.006, [0, 0.02 + i * 0.026, -0.012], GM_L);
  for (let i = 0; i < 4; i++)
    r.pair(
      0.026,
      L / 4,
      0.006,
      [rw / 2 - 0.02, (i + 0.5) * (L / 4), -0.012],
      i % 2 ? HAZ_D : HAZ,
    );
  light(r, [rw / 2 - 0.02, L - 0.008, -0.01], 0.02);
  light(r, [-rw / 2 + 0.02, L - 0.008, -0.01], 0.02);
  const rg = rotorGeo(0.128);
  return {
    hull,
    mount: [0, 0, 0],
    muzzle: [0, -0.1, 0],
    height: 0.2,
    rotors: fans.map((p, i) => ({
      geo: rg,
      at: p,
      axis: "y" as const,
      speed: i ? -34 : 34,
    })),
    ramp: {
      geo: r.build(),
      hinge: [0, B.floor, B.ramp],
      open: 1.85,
      tip: [0, L, 0],
    },
  };
}
