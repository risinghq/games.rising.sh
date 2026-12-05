import type { Faction, UnitKind } from "../../sim/types";
import { type Section, type Vec3 } from "./builder";
import { GOLIATH_RIG, goliathStatic } from "./goliath";
import { botHeight, squadStatic, type BotKind } from "./infantry";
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
  GREEN,
  GLASS,
  EXHAUST,
  type Team,
  teamFaction,
  type ModelDef,
  hullB,
  partB,
  rearRing,
  barrel,
  barrelTip,
  wheels,
  tracks,
  light,
  rotorGeo,
  sided,
  skirt,
  nozzle,
  missile,
  strut,
  shell,
  CRAWLER_LEGS,
  CONDOR_BAY,
} from "./model-kit";

type UnitBuilder = (t: Team) => ModelDef;

export const UNIT_MODELS: Record<UnitKind, UnitBuilder> = {
  stinger: (t) => {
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
  },

  "flak-crawler": (t) => {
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
  },

  mortar: (t) => {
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
    for (const x of [-0.09, -0.03, 0.03, 0.09])
      shell(b, [x, 0.28, 0.32], 0.014);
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
  },

  mastodon: (t) => {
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
  },

  lancer: (t) => {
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
  },

  harvester: (t) => {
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
  },

  scout: (t) => {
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
  },

  wasp: (t) => {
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
  },

  raptor: (t) => {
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
  },

  hornet: (t) => {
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
  },

  mender: (t) => {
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
  },

  // the map draws the Goliath as a posed rig (goliath.ts); this is it standing at rest, every part baked into one
  goliath: (t) => ({
    hull: goliathStatic(teamFaction(t)),
    mount: [0, 0, 0],
    muzzle: [0, 2.1, -0.5],
    rotors: [],
    height: GOLIATH_RIG.height,
  }),

  // robot infantry: the map draws each squad as an animated rig (infantry.ts); this is the squad at ease
  trooper: (t) => squadModel("trooper", t),
  "rocket-squad": (t) => squadModel("rocket-squad", t),
  sniper: (t) => squadModel("sniper", t),

  condor: (t) => {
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
      b.cyl(
        0.016,
        0.016,
        0.004,
        8,
        [sx * 0.085, 0.04, B.ramp + 0.036],
        EXHAUST,
        { rot: [Math.PI / 2, 0, 0], glow: 0.9 },
      );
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
  },
};

function squadModel(kind: BotKind, t: Team): ModelDef {
  const f: Faction = teamFaction(t);
  const h = botHeight(kind);
  return {
    hull: squadStatic(kind, f),
    mount: [0, 0, 0],
    muzzle: [0, h * 0.75, -0.3],
    rotors: [],
    height: h,
  };
}
