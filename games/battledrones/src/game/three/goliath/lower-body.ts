import { BARREL, GM, GM_D, GM_L, HAZ, HAZ_D, type Team } from "../model-kit";
import { type AddPart, lamp, pb } from "./kit";
import { GOLIATH_RIG, type GoliathJoint } from "./skeleton";

const HALF = Math.PI / 2;

/** Legs: a hip ball and armoured thigh, a big knee cap, a shin over a calf piston, flat clawed feet. */
export function addLegs(t: Team, add: AddPart): void {
  const D = GOLIATH_RIG;
  for (const sx of [-1, 1]) {
    const L = sx < 0 ? "L" : "R";
    let b = pb();
    b.sphere(0.13, [0, 0, 0], GM_D, { w: 8, h: 6 });
    b.block(0.26, 0.5, 0.3, [0, -0.3, 0], GM, { taper: -0.12, bevel: 0.04 });
    b.block(0.06, 0.42, 0.32, [sx * 0.15, -0.3, 0], GM_L, {
      bevel: 0.02,
      edge: 1.35,
    });
    b.block(0.065, 0.1, 0.33, [sx * 0.158, -0.13, 0], t.main, {
      bevel: 0.015,
      edge: 1.4,
    });
    b.cyl(0.034, 0.034, 0.42, 6, [0, -0.3, -0.17], BARREL);
    add(`thigh${L}` as GoliathJoint, "legs", b);
    b = pb();
    b.cyl(0.11, 0.11, 0.3, 8, [0, 0, 0], GM_D, { rot: [0, 0, HALF] });
    b.block(0.27, 0.2, 0.12, [0, 0.02, -0.15], GM_L, {
      rot: [-0.25, 0, 0],
      bevel: 0.035,
      edge: 1.4,
    });
    b.block(0.1, 0.035, 0.1, [0, 0.13, -0.15], t.main, {
      rot: [-0.25, 0, 0],
      bevel: 0.01,
    });
    b.block(0.3, 0.5, 0.32, [0, -0.32, 0.02], GM, { taper: 0.12, bevel: 0.04 });
    b.block(0.24, 0.4, 0.07, [0, -0.3, -0.16], GM_L, {
      rot: [-0.1, 0, 0],
      bevel: 0.02,
      edge: 1.3,
    });
    b.cyl(0.04, 0.04, 0.4, 6, [0, -0.3, 0.19], BARREL);
    b.sphere(0.1, [0, -D.shin, 0], GM_D, { w: 8, h: 5 });
    add(`shin${L}` as GoliathJoint, "legs", b);
    b = pb();
    const y0 = -D.ankle;
    b.block(0.42, 0.1, 0.64, [0, y0 + 0.05, -0.08], GM_D, { bevel: 0.02 });
    b.block(0.34, 0.11, 0.44, [0, y0 + 0.15, -0.04], GM, {
      taper: 0.3,
      bevel: 0.03,
    });
    for (const x of [-0.14, 0, 0.14])
      b.block(0.11, 0.08, 0.17, [x, y0 + 0.045, -0.46], GM_L, {
        taper: 0.25,
        bevel: 0.02,
      });
    b.block(0.16, 0.09, 0.16, [0, y0 + 0.05, 0.3], GM_D, { bevel: 0.02 });
    lamp(b, [sx * 0.175, y0 + 0.12, -0.3], 0.035);
    add(`foot${L}` as GoliathJoint, "legs", b);
  }
}

/** Pelvis: hip actuators with team hub caps, a hazard-striped codpiece, the rear power pack, the waist ring. */
export function addPelvis(t: Team, add: AddPart): void {
  const b = pb();
  b.block(0.64, 0.3, 0.5, [0, 0, 0], GM_D, { bevel: 0.04 });
  for (const sx of [-1, 1]) {
    b.cyl(0.15, 0.15, 0.2, 10, [sx * 0.36, 0, 0], GM, { rot: [0, 0, HALF] });
    b.cyl(0.12, 0.12, 0.04, 10, [sx * 0.465, 0, 0], t.main, {
      rot: [0, 0, HALF],
    });
    b.box(0.12, 0.1, 0.5, [sx * 0.52, -0.02, 0], GM_D);
  }
  b.block(0.42, 0.28, 0.1, [0, -0.06, -0.28], GM, {
    rot: [0.2, 0, 0],
    taper: -0.15,
    bevel: 0.03,
  });
  for (let i = 0; i < 4; i++)
    b.box(
      0.07,
      0.18,
      0.012,
      [-0.135 + i * 0.09, -0.07, -0.336],
      i % 2 ? HAZ_D : HAZ,
      { rot: [0.2, 0, 0] },
    );
  b.block(0.5, 0.24, 0.18, [0, 0.03, 0.3], GM, { bevel: 0.03 });
  lamp(b, [0.18, 0.1, 0.395], 0.03);
  lamp(b, [-0.18, 0.1, 0.395], 0.03);
  b.drum(0.26, 0.24, 0.1, 10, [0, 0.19, 0], GM_D, { bevel: 0.02 });
  add("pelvis", "pelvis", b);
}

/** Stabiliser spikes: a sleeve on a knuckle at each hip corner, hazard-banded, its rod and point telescoping out of it. */
export function addSpikes(add: AddPart): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const k = `${sz < 0 ? "F" : "B"}${sx < 0 ? "L" : "R"}`;
      let b = pb();
      b.box(0.16, 0.1, 0.16, [0, 0, 0], GM_D);
      b.block(0.13, 0.42, 0.13, [0, -0.24, 0], GM, { bevel: 0.02 });
      b.box(0.14, 0.06, 0.14, [0, -0.37, 0], HAZ);
      b.box(0.14, 0.04, 0.14, [0, -0.42, 0], HAZ_D);
      add(`spike${k}` as GoliathJoint, "spikes", b);
      b = pb();
      b.cyl(0.04, 0.04, 0.58, 6, [0, -0.34, 0], GM_L);
      b.cone(0.065, 0.16, 6, [0, -0.7, 0], GM_D, { rot: [Math.PI, 0, 0] });
      add(`rod${k}` as GoliathJoint, "spikes", b);
    }
}
