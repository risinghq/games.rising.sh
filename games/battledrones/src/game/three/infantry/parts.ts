import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Faction } from "../../../sim/types";
import { ModelBuilder, type Vec3 } from "../builder";
import { AMBER, BARREL, GM, GM_D, GM_L, TEAMS, WHITE } from "../model-kit";
import { J, INFANTRY_JOINTS, SPECS, type BotKind, type Spec } from "./spec";

type Team = (typeof TEAMS)[Faction];
// --------------------------------------------------------------- parts ---

/**
 * Robot gunmetal runs a step lighter than the vehicles': a robot is nearly all
 * walls and few roofs, and walls near the ground take the model shader's
 * contact shade, so the vehicles' shades would read as a black stick figure.
 */
const R_LIGHT = 0xa3adb8;
const R_MID = 0x7d8791;
const R_DARK = 0x58606a;
const R_JOINT = 0x33373d;

type Parts = (THREE.BufferGeometry | null)[];

/** Robot parts: per-part grade so limbs separate from each other at a glance. */
const pb = () => new ModelBuilder({ grade: 0.16 });

function light(b: ModelBuilder, at: Vec3, s: number): void {
  b.box(s, s * 0.8, s, at, AMBER, { glow: 1 });
}

/** A leg: hip ball and thigh (thigh joint), shin, knee cap and boot (shin joint). */
function legs(
  P: Parts,
  s: Spec,
  w: number,
  knee: number,
  boot: [number, number, number],
): void {
  const ankle = s.hipY - s.thigh - s.shin;
  for (const [th, sh] of [
    [J.thighL, J.shinL],
    [J.thighR, J.shinR],
  ] as const) {
    let b = pb();
    b.cyl(w * 0.5, w * 0.5, w * 1.1, 6, [0, 0, 0], R_JOINT, {
      rot: [0, 0, Math.PI / 2],
    });
    b.block(w, s.thigh + 0.008, w * 1.15, [0, -s.thigh / 2 - 0.002, 0], R_MID, {
      bevel: w * 0.2,
    });
    P[th] = b.build();
    b = pb();
    b.block(
      w * 0.95,
      s.shin * 0.85,
      w * 1.05,
      [0, -s.shin * 0.5, 0.002],
      R_DARK,
      { bevel: w * 0.18 },
    );
    b.block(w * 0.8, 0.026, knee, [0, -0.004, -w * 0.55], R_LIGHT, {
      bevel: 0.005,
    });
    b.block(
      boot[0],
      boot[1],
      boot[2],
      [0, -s.shin - ankle + boot[1] / 2, -boot[2] * 0.18],
      GM_D,
      { bevel: 0.006, edge: 1.6 },
    );
    P[sh] = b.build();
  }
}

/** Plain arms: shoulder ball, upper arm, forearm, fist. */
function arms(P: Parts, s: Spec, w: number): void {
  for (const j of [J.armL, J.armR]) {
    const b = pb();
    b.sphere(w * 0.62, [0, 0, 0], R_JOINT, { w: 6, h: 4 });
    b.block(w, s.arm * 0.5, w * 1.1, [0, -s.arm * 0.29, 0], R_MID, {
      bevel: w * 0.2,
    });
    b.block(w * 1.12, s.arm * 0.46, w * 1.2, [0, -s.arm * 0.74, 0], R_DARK, {
      bevel: w * 0.2,
    });
    b.box(w * 0.85, w * 0.7, w * 0.9, [0, -s.arm, -0.002], R_JOINT);
    P[j] = b.build();
  }
}

const PARTS: Record<BotKind, (t: Team) => Parts> = {
  trooper: (t) => {
    const s = SPECS.trooper;
    const P: Parts = new Array(INFANTRY_JOINTS).fill(null);
    let b = pb();
    b.block(0.084, 0.034, 0.05, [0, 0.004, 0.002], R_DARK, { bevel: 0.008 });
    b.box(0.062, 0.012, 0.054, [0, 0.02, 0.002], R_JOINT);
    P[J.hips] = b.build();
    legs(P, s, 0.036, 0.014, [0.044, 0.022, 0.07]);
    // torso: a chest that widens to the shoulders, a light chest plate, the backpack with a team top
    b = pb();
    b.block(0.064, 0.03, 0.046, [0, 0.008, 0], R_JOINT, { bevel: 0.008 });
    b.block(0.098, 0.07, 0.066, [0, 0.055, 0], R_MID, {
      taper: -0.16,
      bevel: 0.012,
    });
    b.block(0.066, 0.038, 0.012, [0, 0.058, -0.035], R_LIGHT, { bevel: 0.005 });
    light(b, [0.022, 0.07, -0.042], 0.011);
    b.block(0.076, 0.062, 0.036, [0, 0.054, 0.049], R_DARK, { bevel: 0.008 });
    b.block(0.082, 0.016, 0.042, [0, 0.092, 0.05], t.main, {
      bevel: 0.006,
      edge: 1.4,
    });
    light(b, [-0.024, 0.068, 0.068], 0.01);
    b.drum(0.027, 0.022, 0.014, 6, [0, 0.096, 0], GM_D);
    // the big team shoulder pads, sloping out: the squad's colour from above
    for (const sx of [-1, 1])
      b.block(0.054, 0.03, 0.068, [sx * 0.071, 0.084, 0.002], t.main, {
        rot: [0, 0, -sx * 0.3],
        bevel: 0.01,
        edge: 1.45,
      });
    P[J.torso] = b.build();
    // head: a helmet with a wraparound amber visor, a team crest and a whip antenna
    b = pb();
    b.block(0.054, 0.046, 0.056, [0, 0.026, 0.002], R_LIGHT, {
      bevel: 0.012,
      edge: 1.3,
    });
    b.box(0.05, 0.014, 0.014, [0, 0.026, -0.024], AMBER, { glow: 1 });
    b.box(0.058, 0.01, 0.03, [0, 0.026, -0.008], AMBER, { glow: 0.8 });
    b.box(0.014, 0.006, 0.05, [0, 0.051, 0.004], t.main);
    b.cyl(0.003, 0.003, 0.04, 4, [0.021, 0.064, 0.018], GM_D);
    b.sphere(0.007, [0.021, 0.086, 0.018], AMBER, { glow: 1, w: 5, h: 3 });
    P[J.head] = b.build();
    arms(P, s, 0.03);
    // the rifle, gripped at the gun bone's origin
    b = pb();
    b.block(0.02, 0.032, 0.1, [0, 0.01, -0.035], GM_D, { bevel: 0.006 });
    b.tube(0.0065, 0.05, 6, [0, 0.016, -0.105], BARREL);
    b.tube(0.0095, 0.014, 6, [0, 0.016, -0.132], GM);
    b.box(0.014, 0.03, 0.018, [0, -0.012, -0.045], GM);
    b.box(0.016, 0.024, 0.036, [0, 0.006, 0.03], GM);
    b.box(0.01, 0.008, 0.032, [0, 0.03, -0.028], t.main);
    light(b, [0, 0.034, -0.05], 0.008);
    P[J.gun] = b.build();
    return P;
  },

  "rocket-squad": (t) => {
    const s = SPECS["rocket-squad"];
    const P: Parts = new Array(INFANTRY_JOINTS).fill(null);
    let b = pb();
    b.block(0.1, 0.038, 0.058, [0, 0.004, 0.002], R_DARK, { bevel: 0.009 });
    b.box(0.08, 0.014, 0.062, [0, 0.022, 0.002], R_JOINT);
    P[J.hips] = b.build();
    legs(P, s, 0.046, 0.02, [0.056, 0.026, 0.082]);
    // a barrel chest, a rocket rack on the back, oversized pads
    b = pb();
    b.block(0.08, 0.03, 0.056, [0, 0.008, 0], R_JOINT, { bevel: 0.009 });
    b.block(0.124, 0.074, 0.08, [0, 0.056, -0.002], R_MID, {
      taper: -0.1,
      bevel: 0.014,
    });
    b.block(0.084, 0.044, 0.012, [0, 0.058, -0.044], R_LIGHT, { bevel: 0.006 });
    b.box(0.06, 0.008, 0.004, [0, 0.07, -0.051], AMBER, { glow: 0.85 });
    b.block(0.094, 0.064, 0.04, [0, 0.052, 0.058], R_DARK, { bevel: 0.009 });
    b.block(0.1, 0.014, 0.046, [0, 0.09, 0.058], t.main, {
      bevel: 0.006,
      edge: 1.4,
    });
    for (const x of [-0.03, 0, 0.03]) {
      b.cyl(0.0095, 0.0095, 0.045, 6, [x, 0.1, 0.06], WHITE);
      b.cone(0.0095, 0.018, 6, [x, 0.13, 0.06], 0xc84a3a);
    }
    for (const sx of [-1, 1])
      b.block(0.066, 0.036, 0.082, [sx * 0.086, 0.086, 0.002], t.main, {
        rot: [0, 0, -sx * 0.26],
        bevel: 0.012,
        edge: 1.45,
      });
    P[J.torso] = b.build();
    // a squat helm sunk between the pads, a slit visor and a team brow
    b = pb();
    b.block(0.052, 0.04, 0.054, [0, 0.022, 0.004], R_LIGHT, {
      bevel: 0.012,
      edge: 1.3,
    });
    b.box(0.046, 0.01, 0.012, [0, 0.02, -0.022], AMBER, { glow: 1 });
    b.box(0.054, 0.008, 0.02, [0, 0.036, -0.016], t.main);
    P[J.head] = b.build();
    arms(P, s, 0.036);
    // the launcher on the right shoulder: team band, sight, warhead in the mouth
    b = pb();
    b.tube(0.027, 0.25, 8, [0, 0, -0.03], GM);
    b.tube(0.03, 0.045, 8, [0, 0, 0.03], t.main);
    b.tube(0.031, 0.022, 8, [0, 0, -0.15], GM_D);
    b.cone(0.022, 0.034, 8, [0, 0, -0.142], WHITE, {
      rot: [-Math.PI / 2, 0, 0],
    });
    b.cone(0.034, 0.03, 8, [0, 0, 0.1], GM_D, { rot: [-Math.PI / 2, 0, 0] });
    b.block(0.022, 0.022, 0.05, [-0.034, 0.012, -0.05], GM_D, { bevel: 0.005 });
    light(b, [-0.034, 0.014, -0.078], 0.01);
    b.box(0.014, 0.034, 0.016, [0, -0.034, -0.04], GM_D);
    P[J.gun] = b.build();
    return P;
  },

  sniper: (t) => {
    const s = SPECS.sniper;
    const P: Parts = new Array(INFANTRY_JOINTS).fill(null);
    let b = pb();
    b.block(0.07, 0.03, 0.044, [0, 0.004, 0.002], R_DARK, { bevel: 0.007 });
    P[J.hips] = b.build();
    legs(P, s, 0.03, 0.012, [0.04, 0.02, 0.066]);
    // a lean frame under a ragged camouflage shroud, a team mantle over the shoulders
    b = pb();
    b.block(0.07, 0.07, 0.054, [0, 0.042, 0], GM_D, {
      taper: -0.12,
      bevel: 0.01,
    });
    const camo = [0x5c6640, 0x6f6a45, 0x454c31, 0x7c7650];
    b.cone(0.078, 0.12, 6, [0, 0.04, 0.006], camo[0]!, {
      rot: [0, Math.PI / 6, 0],
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      b.box(
        0.036,
        0.075,
        0.006,
        [Math.sin(a) * 0.058, 0.02, Math.cos(a) * 0.058 + 0.008],
        camo[(i + 1) % 4]!,
        {
          rot: [Math.cos(a) * 0.32, a, -Math.sin(a) * 0.32],
        },
      );
    }
    // the shroud's tail hangs to the knees behind
    b.box(0.08, 0.12, 0.008, [0, -0.005, 0.07], camo[2]!, {
      rot: [0.22, 0, 0],
    });
    b.box(0.03, 0.1, 0.009, [-0.03, -0.03, 0.078], camo[3]!, {
      rot: [0.2, 0.2, 0.08],
    });
    b.box(0.03, 0.11, 0.009, [0.028, -0.035, 0.076], camo[1]!, {
      rot: [0.24, -0.2, -0.08],
    });
    b.drum(0.06, 0.042, 0.026, 8, [0, 0.086, 0.004], t.main, {
      bevel: 0.009,
      edge: 1.45,
    });
    b.box(0.042, 0.054, 0.006, [0, 0.06, 0.054], t.main, { rot: [0.32, 0, 0] });
    P[J.torso] = b.build();
    // the hood: a dark face and one amber scope-eye
    b = pb();
    b.sphere(0.032, [0, 0.028, 0.006], camo[2]!, {
      w: 7,
      h: 5,
      scale: [1, 1.12, 1.15],
    });
    b.cone(0.022, 0.03, 5, [0, 0.052, 0.024], camo[0]!, { rot: [0.9, 0, 0] });
    b.box(0.014, 0.008, 0.052, [0, 0.064, 0.008], t.main);
    b.box(0.036, 0.03, 0.012, [0, 0.024, -0.024], GM_D);
    b.sphere(0.0105, [0.007, 0.027, -0.031], AMBER, { glow: 1, w: 6, h: 4 });
    P[J.head] = b.build();
    arms(P, s, 0.026);
    // the rail rifle: twin rails with glowing coils, a long scope, the stock behind the grip
    b = pb();
    b.block(0.02, 0.026, 0.13, [0, 0.004, -0.03], GM_D, { bevel: 0.005 });
    b.box(0.016, 0.022, 0.06, [0, 0.0, 0.06], GM);
    for (const x of [-0.006, 0.006])
      b.box(0.005, 0.009, 0.17, [x, 0.006, -0.18], GM_L);
    for (const z of [-0.12, -0.17, -0.22])
      b.box(0.02, 0.016, 0.006, [0, 0.006, z], AMBER, { glow: 0.9 });
    b.tube(0.009, 0.07, 6, [0, 0.026, -0.04], GM);
    b.box(0.012, 0.012, 0.004, [0, 0.026, -0.076], AMBER, { glow: 1 });
    b.box(0.012, 0.028, 0.012, [0, -0.02, -0.01], GM_D);
    P[J.gun] = b.build();
    return P;
  },
};

const partsCache = new Map<string, Parts>();
export function botParts(kind: BotKind, f: Faction): Parts {
  const key = `${kind}/${f}`;
  let p = partsCache.get(key);
  if (!p) {
    p = PARTS[kind](TEAMS[f]);
    partsCache.set(key, p);
  }
  return p;
}

/** A squad's robots as one rigidly skinned geometry (bone = robot × INFANTRY_JOINTS + joint), shared per kind and side. */
const squadGeos = new Map<string, THREE.BufferGeometry>();
export function squadGeo(kind: BotKind, f: Faction): THREE.BufferGeometry {
  const key = `${kind}/${f}`;
  let geo = squadGeos.get(key);
  if (geo) return geo;
  const parts = botParts(kind, f);
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < SPECS[kind].n; i++)
    for (let j = 0; j < INFANTRY_JOINTS; j++) {
      const p = parts[j];
      if (!p) continue;
      const g = p.clone();
      const n = g.attributes.position!.count;
      const idx = new Uint16Array(n * 4);
      const wt = new Float32Array(n * 4);
      for (let v = 0; v < n; v++) {
        idx[v * 4] = i * INFANTRY_JOINTS + j;
        wt[v * 4] = 1;
      }
      g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4));
      g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(wt, 4));
      list.push(g);
    }
  geo = mergeGeometries(list, false)!;
  for (const g of list) g.dispose();
  squadGeos.set(key, geo);
  return geo;
}
