import type { Vec3 } from "../builder";
import {
  GM,
  GM_D,
  GM_L,
  TRACK,
  BARREL,
  AMBER,
  HAZ,
  HAZ_D,
  GREEN,
  EXHAUST,
  hullB,
  partB,
  rearRing,
  barrel,
  barrelTip,
  wheels,
  tracks,
  light,
  rotorGeo,
  skirt,
  strut,
  shell,
  CRAWLER_LEGS,
  type Team,
  type ModelDef,
} from "../model-kit";

export function stingerModel(t: Team): ModelDef {
  const b = hullB();
  tracks(b, 0.235, 0.17, 0.15, 0.8, 0, t.main);
  b.block(0.34, 0.14, 0.72, [0, 0.2, 0.02], GM, {
    taper: 0.16,
    bevel: 0.035,
  });
  b.block(0.32, 0.05, 0.14, [0, 0.19, -0.37], GM_D, {
    rot: [0.55, 0, 0],
    bevel: 0.015,
  });
  // a team chevron on the front deck points the way
  b.pair(0.13, 0.014, 0.04, [0.055, 0.276, -0.215], t.main, {
    rot: [0, -0.5, 0],
  });
  b.block(0.26, 0.045, 0.16, [0, 0.29, 0.27], GM_D, { bevel: 0.015 });
  b.pair(0.03, 0.03, 0.06, [0.08, 0.32, 0.33], BARREL);
  light(b, [0.12, 0.22, -0.41]);
  light(b, [-0.12, 0.22, -0.41]);
  const hull = b.build();
  const tu = partB();
  tu.drum(0.17, 0.14, 0.11, 7, [0, 0.055, 0], GM, { bevel: 0.025 });
  tu.drum(0.115, 0.095, 0.03, 7, [0, 0.125, 0.01], t.main, { bevel: 0.012 });
  tu.pairBlock(0.05, 0.05, 0.16, [0.13, 0.065, 0.03], t.main, {
    bevel: 0.012,
  });
  tu.block(0.1, 0.07, 0.07, [0, 0.065, -0.15], GM_D, { bevel: 0.015 });
  barrel(tu, [0, 0.065, -0.12], 0.026, 0.34, 0.02, BARREL);
  tu.tube(0.036, 0.06, 6, [0, 0.07, -0.45], GM_D);
  tu.cyl(0.04, 0.045, 0.025, 6, [0.045, 0.152, 0.05], GM_D);
  light(tu, [-0.085, 0.13, -0.07], 0.025);
  return {
    hull,
    turret: tu.build(),
    mount: [0, 0.27, 0.04],
    muzzle: [0, 0.07, -0.48],
    rotors: [],
    height: 0.45,
  };
}

export function flakCrawlerModel(t: Team): ModelDef {
  // a Crawler that crawls: a hex body on six jointed legs (moving parts: they walk, render/entities/),
  // a team carapace, four guns pitched at the sky. No tracks, no fenders: nothing like the tanks.
  const b = hullB();
  b.drum(0.2, 0.17, 0.08, 6, [0, 0.13, 0], GM_D, {
    scale: [1, 1, 1.3],
    bevel: 0.015,
  });
  b.drum(0.24, 0.2, 0.12, 6, [0, 0.19, 0], GM, {
    scale: [1, 1, 1.3],
    bevel: 0.03,
  });
  b.drum(0.19, 0.15, 0.03, 6, [0, 0.31, 0], t.main, {
    scale: [1, 1, 1.3],
    bevel: 0.012,
  });
  // a head with amber eyes
  b.block(0.16, 0.08, 0.1, [0, 0.22, -0.32], GM_D, { bevel: 0.015 });
  light(b, [0.045, 0.24, -0.37], 0.025);
  light(b, [-0.045, 0.24, -0.37], 0.025);
  const hull = b.build();
  // each leg about its hip: a thigh up and out to a team-coloured knee, a shin down to the foot
  const parts: NonNullable<ModelDef["parts"]> = {};
  for (const leg of CRAWLER_LEGS) {
    const dx = leg.side * Math.cos(leg.angle);
    const dz = Math.sin(leg.angle);
    const hip: Vec3 = [dx * 0.17, 0.22, dz * 0.22];
    const knee: Vec3 = [dx * 0.34 - hip[0], 0.34 - hip[1], dz * 0.4 - hip[2]];
    const foot: Vec3 = [dx * 0.45 - hip[0], 0.01 - hip[1], dz * 0.5 - hip[2]];
    const lb = partB();
    strut(lb, [0, 0, 0], knee, 0.032, GM_D);
    strut(lb, knee, foot, 0.026, GM);
    lb.sphere(0.04, knee, t.main, { w: 6, h: 4 });
    lb.cone(0.03, 0.04, 5, [foot[0], foot[1] + 0.01, foot[2]], TRACK);
    parts[leg.name] = { geo: lb.build(), at: hip };
  }
  const tu = partB();
  tu.drum(0.12, 0.1, 0.08, 8, [0, 0.04, 0.02], GM, { bevel: 0.02 });
  const pitch = 0.85;
  tu.block(0.18, 0.06, 0.06, [0, 0.07, -0.07], GM_D, {
    rot: [pitch, 0, 0],
    bevel: 0.01,
  });
  for (const x of [-0.065, -0.025, 0.025, 0.065])
    barrel(tu, [x, 0.07, -0.07], 0.014, 0.3, pitch, BARREL, 5);
  light(tu, [0, 0.09, 0.08], 0.02);
  return {
    hull,
    turret: tu.build(),
    mount: [0, 0.32, 0.04],
    muzzle: barrelTip([0, 0.07, -0.07], 0.32, pitch),
    rotors: [],
    parts,
    height: 0.55,
  };
}

export function mortarModel(t: Team): ModelDef {
  // a siege mortar: a squat carriage on four big wheels, team-coloured cradle cheeks and one huge,
  // fat, banded barrel (the tanks' blue fenders and its own old mudguards read alike from above)
  const b = hullB();
  b.block(0.4, 0.1, 0.72, [0, 0.16, 0.02], GM_D, { bevel: 0.02 });
  wheels(b, 0.25, 0.13, 0.13, 0.1, [-0.22, 0.24]);
  // a front armour box with an amber slit, a shell locker at the back
  b.block(0.36, 0.13, 0.18, [0, 0.27, -0.26], GM, {
    taper: 0.12,
    bevel: 0.03,
  });
  b.box(0.24, 0.03, 0.012, [0, 0.29, -0.352], AMBER, { glow: 0.55 });
  b.block(0.3, 0.08, 0.12, [0, 0.24, 0.32], GM, { bevel: 0.015 });
  for (const x of [-0.09, -0.03, 0.03, 0.09]) shell(b, [x, 0.28, 0.32], 0.014);
  light(b, [0.12, 0.25, -0.36], 0.025);
  light(b, [-0.12, 0.25, -0.36], 0.025);
  const hull = b.build();
  const tu = partB();
  tu.block(0.28, 0.05, 0.24, [0, 0.025, 0.02], GM_D, { bevel: 0.012 });
  tu.pairBlock(0.05, 0.17, 0.2, [0.16, 0.09, 0.02], t.main, { bevel: 0.015 });
  const pitch = 0.9;
  const at: Vec3 = [0, 0.13, 0.06];
  barrel(tu, at, 0.11, 0.34, pitch, BARREL, 10);
  for (const k of [0.1, 0.22])
    barrel(tu, barrelTip(at, k, pitch), 0.12, 0.05, pitch, t.main, 10);
  barrel(tu, barrelTip(at, 0.3, pitch), 0.128, 0.05, pitch, GM_D, 10);
  const tip = barrelTip(at, 0.345, pitch);
  tu.cyl(0.085, 0.085, 0.006, 10, tip, TRACK, {
    rot: [pitch - Math.PI / 2, 0, 0],
  });
  return {
    hull,
    turret: tu.build(),
    mount: [0, 0.22, 0.02],
    muzzle: tip,
    rotors: [],
    height: 0.6,
  };
}

export function mastodonModel(t: Team): ModelDef {
  const b = hullB();
  tracks(b, 0.37, 0.21, 0.21, 0.5, -0.27, t.main);
  tracks(b, 0.37, 0.21, 0.21, 0.5, 0.27, t.main);
  b.block(0.6, 0.22, 1.02, [0, 0.27, 0], GM, { taper: 0.12, bevel: 0.045 });
  b.block(0.56, 0.09, 0.2, [0, 0.25, -0.53], GM_D, {
    rot: [0.5, 0, 0],
    bevel: 0.02,
  });
  b.pairBlock(0.04, 0.12, 0.92, [0.475, 0.22, 0], t.main, { bevel: 0.012 });
  // front deck plates in team colour (the turret covers the middle)
  b.pairBlock(0.15, 0.025, 0.2, [0.14, 0.39, -0.34], t.main, {
    bevel: 0.012,
  });
  b.block(0.4, 0.05, 0.2, [0, 0.4, 0.38], GM_D, { bevel: 0.015 });
  for (const x of [-0.12, 0, 0.12])
    b.box(0.07, 0.02, 0.16, [x, 0.43, 0.38], BARREL);
  light(b, [0.2, 0.26, -0.57]);
  light(b, [-0.2, 0.26, -0.57]);
  const hull = b.build();
  const tu = partB();
  tu.block(0.44, 0.17, 0.46, [0, 0.085, 0.05], GM, {
    taper: 0.18,
    bevel: 0.04,
  });
  tu.block(0.3, 0.13, 0.09, [0, 0.09, -0.2], GM_D, { bevel: 0.02 });
  for (const x of [-0.075, 0.075]) {
    barrel(tu, [x, 0.095, -0.22], 0.035, 0.56, 0.01, BARREL);
    tu.tube(0.05, 0.08, 6, [x, 0.1, -0.78], GM_D);
  }
  tu.block(0.24, 0.022, 0.24, [0, 0.18, 0.09], t.main, { bevel: 0.012 });
  tu.pairBlock(0.04, 0.09, 0.26, [0.225, 0.08, 0.06], t.main, {
    bevel: 0.012,
  });
  tu.cyl(0.06, 0.07, 0.05, 6, [0.1, 0.205, 0.15], GM_L);
  light(tu, [-0.12, 0.18, -0.12], 0.03);
  return {
    hull,
    turret: tu.build(),
    mount: [0, 0.39, 0.06],
    muzzle: [0, 0.1, -0.82],
    rotors: [],
    height: 0.75,
  };
}

export function lancerModel(t: Team): ModelDef {
  // a hover tank: a real tank hull riding on a dark armoured skirt, the lift field's amber glow
  // leaking out round its foot (no tracks, no wheels), and a long laser lance with focusing coils
  const b = hullB();
  skirt(b, 0.66, 0.97, 0.022, 0, [0, 0.03, 0], AMBER, 1);
  skirt(b, 0.58, 0.88, 0.09, 0.04, [0, 0.08, 0], TRACK);
  b.block(0.56, 0.13, 0.82, [0, 0.19, 0.02], GM, {
    taper: 0.14,
    bevel: 0.035,
  });
  b.block(0.46, 0.05, 0.16, [0, 0.19, -0.38], GM_D, {
    rot: [0.5, 0, 0],
    bevel: 0.015,
  });
  // team deck plates either side of the turret and across the back (fenders would read as tracks)
  b.pairBlock(0.1, 0.02, 0.5, [0.15, 0.265, 0.02], t.main, { bevel: 0.008 });
  b.block(0.3, 0.02, 0.1, [0, 0.265, 0.34], t.main, { bevel: 0.008 });
  // engine grilles glowing at the back, lift vents down the flanks
  for (const s of [1, -1]) {
    b.box(0.11, 0.04, 0.012, [s * 0.12, 0.19, 0.434], EXHAUST, { glow: 1 });
    for (const z of [-0.2, 0, 0.2])
      b.box(0.012, 0.025, 0.08, [s * 0.282, 0.19, z], 0x15171a);
  }
  light(b, [0.15, 0.2, -0.47]);
  light(b, [-0.15, 0.2, -0.47]);
  const hull = b.build();
  const tu = partB();
  tu.drum(0.17, 0.13, 0.09, 6, [0, 0.045, 0.02], GM, { bevel: 0.02 });
  tu.drum(0.11, 0.09, 0.025, 6, [0, 0.1, 0.04], t.main, { bevel: 0.01 });
  // the lance: emitter block, barrel, three focusing coils, a glowing lens
  tu.block(0.1, 0.07, 0.1, [0, 0.05, -0.13], GM_D, { bevel: 0.015 });
  tu.tube(0.026, 0.46, 6, [0, 0.05, -0.33], BARREL);
  for (const z of [-0.238, -0.33, -0.422])
    tu.torus(0.042, 0.013, [0, 0.05, z], GM_L, { seg: 8 });
  tu.tube(0.038, 0.04, 8, [0, 0.05, -0.57], GM_D);
  tu.sphere(0.03, [0, 0.05, -0.595], AMBER, { glow: 1, w: 6, h: 4 });
  // heat sinks at the back
  tu.pairBlock(0.03, 0.06, 0.1, [0.09, 0.06, 0.13], GM_D, { bevel: 0.008 });
  light(tu, [-0.08, 0.1, -0.05], 0.022);
  return {
    hull,
    turret: tu.build(),
    mount: [0, 0.255, 0.04],
    muzzle: [0, 0.05, -0.6],
    rotors: [],
    height: 0.45,
  };
}

export function harvesterModel(t: Team): ModelDef {
  const b = hullB();
  b.block(0.4, 0.1, 0.86, [0, 0.16, 0], GM_D, { bevel: 0.02 });
  wheels(b, 0.24, 0.11, 0.11, 0.1, [-0.3, 0, 0.3]);
  b.block(0.4, 0.2, 0.24, [0, 0.31, -0.29], GM, { bevel: 0.035 });
  b.block(0.36, 0.03, 0.2, [0, 0.425, -0.29], t.main, { bevel: 0.012 });
  b.box(0.32, 0.07, 0.02, [0, 0.34, -0.415], AMBER, { glow: 0.55 });
  b.cyl(0.022, 0.022, 0.04, 6, [0.12, 0.46, -0.24], AMBER, { glow: 1 });
  // the scoop, hazard-striped
  b.box(0.46, 0.08, 0.12, [0, 0.13, -0.5], HAZ_D, { rot: [-0.35, 0, 0] });
  for (const x of [-0.18, -0.06, 0.06, 0.18])
    b.box(0.055, 0.084, 0.124, [x, 0.13, -0.5], HAZ, { rot: [-0.35, 0, 0] });
  for (const x of [-0.16, -0.08, 0, 0.08, 0.16])
    b.cone(0.022, 0.06, 4, [x, 0.08, -0.57], GM_D, {
      rot: [-Math.PI / 2 - 0.3, 0, 0],
    });
  // the cargo bin, rimmed in team colour
  b.box(0.4, 0.03, 0.56, [0, 0.22, 0.14], GM_D);
  b.block(0.42, 0.18, 0.03, [0, 0.3, -0.14], GM, { bevel: 0.01 });
  b.block(0.42, 0.18, 0.03, [0, 0.3, 0.42], GM, { bevel: 0.01 });
  b.pairBlock(0.03, 0.18, 0.56, [0.2, 0.3, 0.14], GM, { bevel: 0.01 });
  b.pairBlock(0.045, 0.02, 0.6, [0.2, 0.398, 0.14], t.main, { bevel: 0.008 });
  b.block(0.44, 0.02, 0.045, [0, 0.398, 0.42], t.main, { bevel: 0.008 });
  b.pair(0.012, 0.05, 0.5, [0.218, 0.32, 0.14], t.main);
  const hull = b.build();
  const c = partB();
  const lumps: [number, number, number, number][] = [
    [-0.1, 0.0, 0.05, 0x8a6a3a],
    [0.08, 0.1, 0.06, 0xb08a4a],
    [-0.05, 0.25, 0.05, 0x6e5a40],
    [0.1, 0.3, 0.045, 0x9a7a44],
    [0, 0.15, 0.06, 0xc9a65a],
    [-0.12, 0.33, 0.04, 0x7a6448],
  ];
  lumps.forEach(([x, z, s, col], i) =>
    c.box(s * 2.2, s * 1.6, s * 2, [x, 0.36, z], col, {
      rot: [i * 0.7, i * 1.3, i * 0.4],
    }),
  );
  c.cone(0.03, 0.09, 5, [0.05, 0.4, 0.22], GREEN, { glow: 0.6 });
  return {
    hull,
    mount: [0, 0, 0],
    muzzle: [0, 0.3, -0.5],
    rotors: [],
    cargo: c.build(),
    height: 0.5,
  };
}

export function scoutModel(t: Team): ModelDef {
  const b = partB();
  b.sphere(0.1, [0, 0, 0], GM, { w: 8, h: 6, scale: [1, 0.6, 1.3] });
  b.sphere(0.038, [0, -0.01, -0.125], AMBER, { glow: 1, w: 6, h: 4 });
  b.box(0.03, 0.02, 0.4, [0, 0, 0], GM_D, { rot: [0, Math.PI / 4, 0] });
  b.box(0.03, 0.02, 0.4, [0, 0, 0], GM_D, { rot: [0, -Math.PI / 4, 0] });
  const at: Vec3[] = [];
  for (const [x, z] of [
    [0.14, -0.14],
    [-0.14, -0.14],
    [0.14, 0.14],
    [-0.14, 0.14],
  ] as [number, number][]) {
    b.cyl(0.03, 0.03, 0.05, 8, [x, 0.005, z], GM);
    b.torus(0.085, 0.015, [x, 0.02, z], z < 0 ? t.main : rearRing(t), {
      rot: [Math.PI / 2, 0, 0],
      seg: 14,
    });
    at.push([x, 0.04, z]);
  }
  b.block(0.08, 0.03, 0.09, [0, 0.055, 0.02], t.main, { bevel: 0.012 });
  const rg = rotorGeo(0.075);
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, 0, -0.15],
    rotors: at.map((p) => ({ geo: rg, at: p, axis: "y", speed: 40 })),
    height: 0.15,
  };
}

export function menderModel(t: Team): ModelDef {
  const b = partB();
  b.drum(0.19, 0.17, 0.08, 12, [0, 0, 0], GM_L, { bevel: 0.015 });
  b.sphere(0.11, [0, 0.03, 0], GM, { w: 10, h: 5, phi: Math.PI / 2 });
  b.box(0.15, 0.022, 0.048, [0, 0.146, 0], GREEN, { glow: 1 });
  b.box(0.048, 0.022, 0.15, [0, 0.146, 0], GREEN, { glow: 1 });
  b.torus(0.25, 0.024, [0, 0, 0], t.main, {
    rot: [Math.PI / 2, 0, 0],
    seg: 20,
  });
  b.cyl(0.05, 0.03, 0.04, 8, [0, -0.06, 0], GREEN, { glow: 0.8 });
  const at: Vec3[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 0.25;
    const z = Math.sin(a) * 0.25;
    b.cyl(0.03, 0.03, 0.04, 6, [x, 0.01, z], GM_D);
    at.push([x, 0.04, z]);
  }
  const rg = rotorGeo(0.07);
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, -0.06, 0],
    rotors: at.map((p) => ({ geo: rg, at: p, axis: "y", speed: 36 })),
    height: 0.15,
  };
}
