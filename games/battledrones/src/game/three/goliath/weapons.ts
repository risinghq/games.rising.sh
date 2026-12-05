import { BARREL, GM, GM_D, HAZ, HAZ_D, TRACK, type Team } from "../model-kit";
import { type AddPart, lamp, pb } from "./kit";
import type { GoliathJoint } from "./skeleton";

const HALF = Math.PI / 2;

/** Arms: a shoulder drum under a team pauldron, the upper arm, and a cannon for a forearm. */
export function addArms(t: Team, add: AddPart): void {
  for (const sx of [-1, 1]) {
    const L = sx < 0 ? "L" : "R";
    let b = pb();
    b.cyl(0.16, 0.16, 0.26, 10, [sx * 0.06, 0, 0], GM_D, { rot: [0, 0, HALF] });
    b.block(0.44, 0.06, 0.52, [sx * 0.12, 0.07, 0], GM_D, {
      rot: [0, 0, -sx * 0.32],
      bevel: 0.015,
    });
    b.block(0.42, 0.16, 0.5, [sx * 0.12, 0.15, 0], t.main, {
      rot: [0, 0, -sx * 0.32],
      bevel: 0.045,
      edge: 1.45,
    });
    b.block(0.24, 0.34, 0.28, [sx * 0.06, -0.2, 0], GM, { bevel: 0.03 });
    b.cyl(0.115, 0.115, 0.28, 10, [sx * 0.06, -0.36, 0], GM_D, {
      rot: [0, 0, HALF],
    });
    lamp(b, [sx * 0.2, 0.12, -0.26], 0.03);
    add(`shoulder${L}` as GoliathJoint, "arms", b);
    b = pb();
    b.block(0.27, 0.27, 0.64, [0, 0, -0.2], GM, { bevel: 0.04 });
    b.block(0.12, 0.03, 0.5, [0, 0.145, -0.2], t.main, { bevel: 0.01 });
    b.block(0.04, 0.16, 0.36, [sx * 0.15, 0, -0.18], GM_D, { bevel: 0.01 });
    for (let i = 0; i < 3; i++)
      b.box(0.012, 0.12, 0.04, [sx * 0.175, 0, -0.06 - i * 0.1], TRACK);
    b.tube(0.065, 0.44, 8, [0, 0, -0.72], BARREL);
    b.tube(0.088, 0.12, 8, [0, 0, -0.9], GM_D);
    b.tube(0.05, 0.02, 8, [0, 0, -0.965], 0x111214);
    lamp(b, [-sx * 0.1, 0.1, -0.5], 0.03);
    add(`cannon${L}` as GoliathJoint, "arms", b);
  }
}

/** The shoulder mortar pods: four tubes each, a team top, hazard-banded. */
export function addPods(t: Team, add: AddPart): void {
  for (const sx of [-1, 1]) {
    const b = pb();
    b.block(0.2, 0.12, 0.22, [0, 0, 0.04], GM_D, { bevel: 0.02 });
    b.block(0.34, 0.3, 0.5, [0, 0.17, -0.1], GM, { bevel: 0.03 });
    b.block(0.32, 0.035, 0.46, [0, 0.33, -0.1], t.main, {
      bevel: 0.012,
      edge: 1.45,
    });
    for (let i = 0; i < 4; i++)
      b.box(
        0.088,
        0.31,
        0.04,
        [-0.13 + i * 0.087, 0.17, 0.13],
        i % 2 ? HAZ_D : HAZ,
      );
    for (const x of [-0.075, 0.075])
      for (const y of [0.095, 0.245]) {
        b.cyl(0.06, 0.06, 0.03, 8, [x, y, -0.35], GM_D, { rot: [HALF, 0, 0] });
        b.cyl(0.045, 0.045, 0.034, 8, [x, y, -0.352], TRACK, {
          rot: [HALF, 0, 0],
        });
      }
    add(sx < 0 ? "podL" : "podR", "pods", b);
  }
}

/** The machine guns: ball mounts under the chest's front corners, twin barrels. */
export function addMachineGuns(add: AddPart): void {
  for (const sx of [-1, 1]) {
    const b = pb();
    b.sphere(0.08, [0, 0, 0], GM_D, { w: 8, h: 6 });
    b.block(0.12, 0.09, 0.14, [0, 0, -0.08], GM, { bevel: 0.02 });
    for (const x of [-0.028, 0.028])
      b.tube(0.018, 0.24, 6, [x, 0, -0.26], BARREL);
    add(sx < 0 ? "mgL" : "mgR", "mg", b);
  }
}
