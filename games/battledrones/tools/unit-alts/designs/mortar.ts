import type { Design } from "../parts";
import type { Vec3 } from "../../../src/game/three/builder";
import {
  GM,
  GM_D,
  GM_L,
  AMBER,
  TRACK,
  BARREL,
  HAZ,
} from "../../../src/game/three/model-kit";
import {
  partB,
  hullB,
  light,
  barrel,
  barrelTip,
  wheels,
  strut,
  tube,
  shell,
} from "../parts";

// ------------------------------------------------------- Mortar (artillery) candidates ---
export const MORTAR_DESIGNS: Design[] = [
  // Today: blue mudguards down both sides of a grey box, like the tanks' fenders; from above the
  // wheels hide under them and the steep tube foreshortens to a dark stub.
  {
    kind: "mortar",
    id: "outrigger",
    name: "M1 · Outrigger carrier",
    blurb:
      "A six-wheeled carrier with an open bay and shell racks, a fat tube on a baseplate, four team-coloured stabiliser legs splayed out",
    make: (t) => {
      const b = hullB();
      b.block(0.34, 0.1, 0.86, [0, 0.15, 0], GM_D, { bevel: 0.02 });
      wheels(b, 0.21, 0.1, 0.1, 0.08, [-0.3, -0.02, 0.26]);
      // the cab: amber windscreen, team roof
      b.block(0.32, 0.15, 0.22, [0, 0.27, -0.3], GM, {
        taper: 0.12,
        bevel: 0.03,
      });
      b.block(0.26, 0.025, 0.15, [0, 0.355, -0.31], t.main, { bevel: 0.01 });
      b.box(0.26, 0.04, 0.012, [0, 0.29, -0.415], AMBER, { glow: 0.55 });
      // the open bay: deck, low dark walls, shells racked at the back
      b.block(0.36, 0.04, 0.54, [0, 0.22, 0.13], GM, { bevel: 0.01 });
      b.pairBlock(0.025, 0.06, 0.54, [0.17, 0.27, 0.13], GM_D, {
        bevel: 0.008,
      });
      b.block(0.36, 0.06, 0.025, [0, 0.27, 0.39], GM_D, { bevel: 0.008 });
      for (const x of [-0.12, -0.06, 0, 0.06, 0.12]) shell(b, [x, 0.27, 0.34]);
      // stabiliser legs: team struts from the bay's corners out to hazard-yellow feet
      for (const s of [1, -1])
        for (const [z0, z1] of [
          [-0.08, -0.26],
          [0.34, 0.52],
        ]) {
          strut(b, [s * 0.17, 0.22, z0!], [s * 0.38, 0.03, z1!], 0.024, t.main);
          b.block(0.09, 0.025, 0.09, [s * 0.39, 0.015, z1!], HAZ, {
            bevel: 0.006,
          });
        }
      light(b, [0.11, 0.25, -0.42], 0.025);
      light(b, [-0.11, 0.25, -0.42], 0.025);
      const hull = b.build();
      const tu = partB();
      tu.drum(0.12, 0.11, 0.035, 8, [0, 0.018, 0], GM_D, { bevel: 0.01 });
      tu.pairBlock(0.03, 0.1, 0.09, [0.08, 0.07, 0.0], GM, { bevel: 0.01 });
      const muzzle = tube(tu, [0, 0.08, 0.03], 0.065, 0.32, 1.05, t);
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.24, 0.08],
        muzzle,
        rotors: [],
        height: 0.6,
      };
    },
  },
  {
    kind: "mortar",
    id: "siege",
    name: "M2 · Siege mortar",
    blurb:
      "A squat carriage on four big wheels, team-coloured cradle cheeks and one huge, fat, banded barrel",
    make: (t) => {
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
      tu.pairBlock(0.05, 0.17, 0.2, [0.16, 0.09, 0.02], t.main, {
        bevel: 0.015,
      });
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
  },
  {
    kind: "mortar",
    id: "towed",
    name: "M3 · Towed mortar",
    blurb:
      "A little tractor towing the mortar on a two-wheeled trailer, its split trail dug in behind: two parts, nose to tail",
    make: (t) => {
      const b = hullB();
      // the tractor: a cab on four wheels, team roof, shells on its load bed
      b.block(0.3, 0.08, 0.38, [0, 0.13, -0.3], GM_D, { bevel: 0.015 });
      wheels(b, 0.18, 0.08, 0.08, 0.07, [-0.42, -0.2]);
      b.block(0.28, 0.14, 0.2, [0, 0.24, -0.36], GM, {
        taper: 0.12,
        bevel: 0.025,
      });
      b.block(0.22, 0.022, 0.14, [0, 0.32, -0.37], t.main, { bevel: 0.008 });
      b.box(0.22, 0.035, 0.012, [0, 0.26, -0.465], AMBER, { glow: 0.55 });
      b.block(0.26, 0.04, 0.14, [0, 0.19, -0.17], GM, { bevel: 0.01 });
      for (const x of [-0.08, 0, 0.08]) shell(b, [x, 0.22, -0.17], 0.015);
      light(b, [0.09, 0.2, -0.49], 0.022);
      light(b, [-0.09, 0.2, -0.49], 0.022);
      // the tow bar, then the trailer: a platform on two wheels, team mudguards, a split trail
      b.box(0.03, 0.03, 0.18, [0, 0.12, -0.03], GM_D);
      b.block(0.26, 0.05, 0.3, [0, 0.14, 0.2], GM, { bevel: 0.012 });
      wheels(b, 0.18, 0.09, 0.09, 0.06, [0.15]);
      b.pairBlock(0.08, 0.02, 0.16, [0.18, 0.2, 0.15], t.main, {
        bevel: 0.006,
      });
      for (const s of [1, -1]) {
        strut(b, [s * 0.07, 0.13, 0.33], [s * 0.15, 0.02, 0.56], 0.018, GM_D);
        b.block(0.07, 0.04, 0.03, [s * 0.155, 0.02, 0.57], HAZ, {
          bevel: 0.006,
        });
      }
      const hull = b.build();
      const tu = partB();
      tu.drum(0.1, 0.09, 0.03, 8, [0, 0.015, 0], GM_D, { bevel: 0.008 });
      const muzzle = tube(tu, [0, 0.06, 0.03], 0.055, 0.3, 1.0, t);
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.17, 0.18],
        muzzle,
        rotors: [],
        height: 0.55,
      };
    },
  },
  {
    kind: "mortar",
    id: "hatch",
    name: "M4 · Roof-hatch carrier",
    blurb:
      "An eight-wheeled armoured car, its big roof hatch open: team-coloured doors standing up fore and aft, the tube firing out of the well",
    make: (t) => {
      const b = hullB();
      wheels(b, 0.2, 0.08, 0.08, 0.07, [-0.3, -0.1, 0.1, 0.3]);
      b.block(0.34, 0.08, 0.84, [0, 0.13, 0], GM_D, { bevel: 0.015 });
      b.block(0.38, 0.15, 0.8, [0, 0.24, 0.02], GM, {
        taper: 0.1,
        bevel: 0.03,
      });
      b.block(0.34, 0.06, 0.12, [0, 0.24, -0.42], GM_D, {
        rot: [0.5, 0, 0],
        bevel: 0.015,
      });
      // the open roof well, its doors standing up ahead of it and behind it
      b.box(0.22, 0.012, 0.34, [0, 0.322, 0.14], TRACK);
      b.block(0.24, 0.018, 0.17, [0, 0.39, -0.08], t.main, {
        rot: [0.9, 0, 0],
        bevel: 0.006,
      });
      b.block(0.24, 0.018, 0.17, [0, 0.39, 0.36], t.main, {
        rot: [-0.9, 0, 0],
        bevel: 0.006,
      });
      // a cupola and a small team plate up front
      b.drum(0.06, 0.05, 0.04, 8, [0.08, 0.34, -0.22], GM_L, { bevel: 0.01 });
      b.block(0.12, 0.018, 0.1, [-0.07, 0.325, -0.24], t.main, {
        bevel: 0.006,
      });
      light(b, [0.12, 0.25, -0.46], 0.025);
      light(b, [-0.12, 0.25, -0.46], 0.025);
      const hull = b.build();
      const tu = partB();
      tu.drum(0.08, 0.07, 0.03, 8, [0, 0.015, 0], GM_D, { bevel: 0.008 });
      const muzzle = tube(tu, [0, 0.05, 0.03], 0.05, 0.36, 1.15, t);
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.32, 0.14],
        muzzle,
        rotors: [],
        height: 0.6,
      };
    },
  },
];
