import type { Design } from "../parts";
import type { Vec3 } from "../../../src/game/three/builder";
import {
  GM,
  GM_D,
  GM_L,
  AMBER,
  WHITE,
  TRACK,
  BARREL,
} from "../../../src/game/three/model-kit";
import {
  partB,
  hullB,
  light,
  barrel,
  barrelTip,
  wheels,
  tracks,
  strut,
} from "../parts";

// ------------------------------------------------- Flak Crawler (anti-air tank) candidates ---
export const FLAK_CRAWLER_DESIGNS: Design[] = [
  // Today it shares the Stinger's and the Mastodon's tracked hull and team fenders: only the turret
  // differs, and at play zoom its upright barrels foreshorten to nothing. Only F4 keeps the fenders.
  {
    kind: "flak-crawler",
    id: "gepard",
    name: "F1 · Radar gun tank",
    blurb:
      "Plain dark tracks, twin cannons on the turret's flanks, a big team-coloured search dish on its back",
    make: (t) => {
      const b = hullB();
      tracks(b, 0.25, 0.18, 0.16, 0.84, 0);
      b.block(0.4, 0.15, 0.8, [0, 0.2, 0], GM, { taper: 0.12, bevel: 0.035 });
      b.block(0.36, 0.06, 0.1, [0, 0.2, -0.42], GM_D, {
        rot: [0.45, 0, 0],
        bevel: 0.015,
      });
      b.block(0.3, 0.04, 0.14, [0, 0.29, 0.33], GM_D, { bevel: 0.012 });
      light(b, [0.13, 0.22, -0.45]);
      light(b, [-0.13, 0.22, -0.45]);
      const hull = b.build();
      const tu = partB();
      tu.block(0.26, 0.15, 0.32, [0, 0.075, 0.02], GM, {
        taper: 0.1,
        bevel: 0.03,
      });
      // a cannon on each flank, in a team-coloured cradle, pitched well up
      const pitch = 0.95;
      for (const s of [1, -1]) {
        tu.block(0.07, 0.11, 0.22, [s * 0.165, 0.08, -0.02], t.main, {
          bevel: 0.012,
        });
        barrel(tu, [s * 0.165, 0.09, -0.1], 0.02, 0.44, pitch, BARREL, 6);
        barrel(
          tu,
          barrelTip([s * 0.165, 0.09, -0.1], 0.4, pitch),
          0.03,
          0.06,
          pitch,
          GM_D,
          6,
        );
      }
      // the tracking radar ball between the guns
      tu.sphere(0.05, [0, 0.13, -0.13], GM_L, { w: 8, h: 5 });
      // the search radar: a big dish on a mast at the back, tipped skyward
      tu.cyl(0.016, 0.016, 0.14, 5, [0, 0.2, 0.15], GM_D);
      tu.cyl(0.17, 0.12, 0.035, 14, [0, 0.29, 0.17], t.main, {
        rot: [0.45, 0, 0],
      });
      tu.torus(0.17, 0.014, [0, 0.302, 0.178], GM_D, {
        rot: [Math.PI / 2 + 0.45, 0, 0],
        seg: 14,
      });
      tu.cone(0.022, 0.07, 5, [0, 0.34, 0.19], GM_L, { rot: [0.45, 0, 0] });
      light(tu, [0, 0.38, 0.21], 0.022);
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.28, 0.02],
        muzzle: barrelTip([0.165, 0.09, -0.1], 0.46, pitch),
        rotors: [],
        height: 0.65,
      };
    },
  },
  {
    kind: "flak-crawler",
    id: "halftrack",
    name: "F2 · Half-track quad",
    blurb:
      "An armoured cab on wheels up front, tracks behind, an open team-railed bed with a quad gun on a ring",
    make: (t) => {
      const b = hullB();
      wheels(b, 0.21, 0.09, 0.09, 0.07, [-0.3]);
      tracks(b, 0.23, 0.17, 0.15, 0.46, 0.17);
      b.block(0.36, 0.1, 0.86, [0, 0.15, 0], GM_D, { bevel: 0.02 });
      // the cab: amber visor slit, team roof, mudguards over the front wheels
      b.block(0.34, 0.15, 0.24, [0, 0.27, -0.26], GM, {
        taper: 0.12,
        bevel: 0.03,
      });
      b.block(0.28, 0.025, 0.17, [0, 0.355, -0.27], t.main, { bevel: 0.01 });
      b.box(0.26, 0.03, 0.012, [0, 0.3, -0.385], AMBER, { glow: 0.6 });
      b.block(0.3, 0.06, 0.08, [0, 0.19, -0.42], GM_D, {
        rot: [0.5, 0, 0],
        bevel: 0.015,
      });
      b.pairBlock(0.1, 0.02, 0.18, [0.21, 0.2, -0.3], GM, { bevel: 0.008 });
      // the open gun bed, railed in team colour
      b.block(0.44, 0.04, 0.5, [0, 0.22, 0.15], GM, { bevel: 0.012 });
      b.pairBlock(0.03, 0.08, 0.5, [0.205, 0.28, 0.15], t.main, {
        bevel: 0.01,
      });
      b.block(0.44, 0.08, 0.03, [0, 0.28, 0.4], t.main, { bevel: 0.01 });
      light(b, [0.12, 0.23, -0.44]);
      light(b, [-0.12, 0.23, -0.44]);
      const hull = b.build();
      const tu = partB();
      tu.drum(0.14, 0.13, 0.04, 12, [0, 0.02, 0], GM_D, { bevel: 0.01 });
      tu.torus(0.14, 0.014, [0, 0.042, 0], t.main, {
        rot: [Math.PI / 2, 0, 0],
        seg: 16,
      });
      // the quad mount: breech, ammo drums either side, four barrels in a square pitched steeply up
      const pitch = 0.95;
      tu.block(0.14, 0.1, 0.13, [0, 0.1, 0.02], GM, { bevel: 0.015 });
      tu.cyl(0.04, 0.04, 0.05, 8, [0.1, 0.1, 0.03], GM_L, {
        rot: [0, 0, Math.PI / 2],
      });
      tu.cyl(0.04, 0.04, 0.05, 8, [-0.1, 0.1, 0.03], GM_L, {
        rot: [0, 0, Math.PI / 2],
      });
      for (const x of [-0.035, 0.035])
        for (const y of [0.08, 0.13])
          barrel(tu, [x, y, -0.03], 0.014, 0.34, pitch, BARREL, 5);
      // the gunner's seat behind, a shield plate in front
      tu.block(0.08, 0.05, 0.06, [0, 0.07, 0.11], GM_D, { bevel: 0.01 });
      tu.block(0.22, 0.09, 0.015, [0, 0.11, -0.07], GM, {
        rot: [-0.35, 0, 0],
        bevel: 0.005,
      });
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.24, 0.15],
        muzzle: barrelTip([0, 0.105, -0.03], 0.34, pitch),
        rotors: [],
        height: 0.6,
      };
    },
  },
  {
    kind: "flak-crawler",
    id: "spider",
    name: "F3 · Spider crawler",
    blurb:
      "A Crawler that crawls: a hexagonal body on six jointed legs, team carapace, quad guns on top (legs stay still for now)",
    make: (t) => {
      const b = hullB();
      // six legs: a thigh up and out to the knee, a shin down to the foot
      for (const s of [1, -1])
        for (const a of [-0.8, 0, 0.8]) {
          const dx = s * Math.cos(a);
          const dz = Math.sin(a);
          const hip: Vec3 = [dx * 0.17, 0.22, dz * 0.22];
          const knee: Vec3 = [dx * 0.34, 0.34, dz * 0.4];
          const foot: Vec3 = [dx * 0.45, 0.01, dz * 0.5];
          strut(b, hip, knee, 0.032, GM_D);
          strut(b, knee, foot, 0.026, GM);
          b.sphere(0.04, knee, t.main, { w: 6, h: 4 });
          b.cone(0.03, 0.04, 5, [foot[0], 0.02, foot[2]], TRACK);
        }
      // the body: a dark belly, a hex hull, a team carapace on top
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
        height: 0.55,
      };
    },
  },
  {
    kind: "flak-crawler",
    id: "radome",
    name: "F4 · Radome",
    blurb:
      "Today's hull and team fenders, but a big pale radar dome with a team band for a turret, a six-barrel rotary cannon out of its face",
    make: (t) => {
      const b = hullB();
      tracks(b, 0.25, 0.18, 0.16, 0.84, 0, t.main);
      b.block(0.4, 0.15, 0.8, [0, 0.2, 0], GM, { taper: 0.12, bevel: 0.035 });
      b.block(0.36, 0.06, 0.1, [0, 0.2, -0.42], GM_D, {
        rot: [0.45, 0, 0],
        bevel: 0.015,
      });
      b.block(0.3, 0.02, 0.12, [0, 0.285, 0.33], t.main, { bevel: 0.008 });
      light(b, [0.13, 0.22, -0.45]);
      light(b, [-0.13, 0.22, -0.45]);
      const hull = b.build();
      const tu = partB();
      tu.sphere(0.2, [0, 0.03, 0.03], WHITE, { w: 16, h: 8, phi: Math.PI / 2 });
      tu.cyl(0.205, 0.205, 0.05, 16, [0, 0.03, 0.03], t.main);
      // the rotary cannon: six barrels round a hub, a clamp halfway along
      const pitch = 0.6;
      const at: Vec3 = [0, 0.1, -0.13];
      tu.tube(
        0.05,
        0.08,
        8,
        [0, 0.1 + Math.sin(pitch) * 0.03, -0.13 - Math.cos(pitch) * 0.03],
        GM_D,
        { rot: [pitch, 0, 0] },
      );
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        barrel(
          tu,
          [
            Math.cos(a) * 0.025,
            at[1] + Math.sin(a) * 0.025 * Math.cos(pitch),
            at[2] + Math.sin(a) * 0.025 * Math.sin(pitch),
          ],
          0.009,
          0.36,
          pitch,
          BARREL,
          4,
        );
      }
      tu.tube(
        0.04,
        0.025,
        8,
        [0, at[1] + Math.sin(pitch) * 0.24, at[2] - Math.cos(pitch) * 0.24],
        GM_D,
        { rot: [pitch, 0, 0] },
      );
      return {
        hull,
        turret: tu.build(),
        mount: [0, 0.27, 0.03],
        muzzle: barrelTip(at, 0.38, pitch),
        rotors: [],
        height: 0.55,
      };
    },
  },
];
