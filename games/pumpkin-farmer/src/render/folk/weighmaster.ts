// The Weighmaster: an elephant seal, twice everyone else's size, never impressed (from the prototype).
import * as THREE from "three";
import {
  PI,
  C,
  part,
  taperTube,
  disposeTree,
  ICO0,
  ICO1,
  CYL,
  CYL8,
  BOX,
} from "../kit.js";
import { skinRig } from "./skinning.js";

export function makeWeighmaster() {
  const root = new THREE.Group(),
    body = new THREE.Bone();
  root.add(body);
  const fur = C(0x86776a),
    light = C(0xa59585),
    fold = C(0x74665a),
    flip = C(0x6b5f55),
    dark = C(0x26211e);
  const navy = C(0x34445a),
    gold = C(0xe5c66b),
    sashM = C(0xb5543f);
  part(ICO1, fur, [0, 0.7, -1.8], [1.0, 0.7, 1.4], [0.1, 0, 0], body);
  part(ICO1, fur, [0, 0.98, -0.55], [1.22, 0.98, 1.25], [0, 0, 0], body);
  part(ICO1, light, [0, 0.5, -0.45], [1.0, 0.45, 1.25], [0, 0, 0], body);
  for (const sx of [-1, 1])
    part(
      ICO0,
      flip,
      [sx * 0.42, 0.16, -3.1],
      [0.45, 0.07, 0.58],
      [0, sx * 0.4, sx * 0.15],
      body,
    );
  part(
    ICO1,
    C(0x7a6c60),
    [-0.82, 0.55, 0.62],
    [0.27, 0.6, 0.42],
    [0.3, 0, -0.3],
    body,
  ); // propping flipper
  const chest = new THREE.Bone();
  chest.position.set(0, 0.95, 0.05);
  body.add(chest);
  part(ICO1, fur, [0, 0.95, 0.25], [1.02, 1.2, 0.92], [-0.32, 0, 0], chest);
  part(
    ICO1,
    C(0xb3968a),
    [0, 0.78, 0.66],
    [0.72, 0.85, 0.42],
    [-0.32, 0, 0],
    chest,
  );
  for (let i = 0; i < 3; i++)
    part(
      ICO1,
      fold,
      [0, 1.62 + i * 0.16, 0.38 + i * 0.05],
      [0.8 - i * 0.07, 0.11, 0.7 - i * 0.06],
      [-0.3, 0, 0],
      chest,
    );
  part(
    new THREE.TorusGeometry(1, 0.075, 4, 20).rotateX(PI / 2),
    sashM,
    [0, 0.95, 0.27],
    [1.03, 1, 0.95],
    [-0.32, 0, 0.62],
    chest,
  );
  part(
    ICO1,
    gold,
    [0.38, 1.05, 1.0],
    [0.13, 0.13, 0.05],
    [-0.3, 0.25, 0],
    chest,
  );
  part(ICO0, sashM, [0.38, 0.88, 1.0], [0.05, 0.12, 0.03], [0, 0, 0.3], chest);
  const head = new THREE.Bone();
  head.position.set(0, 1.95, 0.5);
  chest.add(head);
  part(ICO1, fur, [0, 0, 0], [0.62, 0.55, 0.66], [0, 0, 0], head);
  part(ICO1, light, [0, -0.2, 0.48], [0.42, 0.3, 0.34], [0, 0, 0], head);
  part(BOX, dark, [0, -0.38, 0.66], [0.24, 0.025, 0.05], [0, 0, 0], head); // flat, unimpressed mouth
  for (const sx of [-1, 1]) {
    part(
      ICO0,
      dark,
      [sx * 0.3, 0.12, 0.52],
      [0.07, 0.07, 0.05],
      [0, 0, 0],
      head,
    );
    part(
      ICO1,
      fur,
      [sx * 0.3, 0.19, 0.53],
      [0.13, 0.065, 0.09],
      [0.15, 0, sx * -0.28],
      head,
    ); // heavy lids
    for (let k = 0; k < 3; k++)
      part(
        CYL,
        C(0xe8e1d6),
        [sx * 0.62, -0.22 - k * 0.07, 0.62],
        [0.012, 0.52, 0.012],
        [0, sx * 0.25, sx * (PI / 2 - 0.12 + k * 0.14)],
        head,
      );
  }
  part(CYL8, navy, [0.04, 0.56, -0.04], [0.27, 0.16, 0.27], [0, 0, 0.14], head);
  part(CYL8, gold, [0.04, 0.5, -0.04], [0.28, 0.045, 0.28], [0, 0, 0.14], head);
  part(
    CYL8,
    navy,
    [0.06, 0.47, 0.18],
    [0.27, 0.03, 0.2],
    [0.12, 0, 0.14],
    head,
  );
  part(ICO0, gold, [0.07, 0.58, 0.24], [0.06, 0.06, 0.03], [0, 0, 0], head);
  const nose = new THREE.Bone();
  nose.position.set(0, 0.06, 0.58);
  head.add(nose);
  taperTube(
    [
      [0, 0, 0],
      [0, 0.08, 0.2],
      [0, -0.04, 0.38],
      [0, -0.28, 0.44],
      [0, -0.5, 0.37],
    ],
    0.21,
    0.13,
    C(0x8c7b6f),
    nose,
  );
  part(ICO0, dark, [0, -0.54, 0.35], [0.07, 0.05, 0.07], [0, 0, 0], nose);
  const arm = new THREE.Bone();
  arm.position.set(0.88, 0.95, 0.45);
  chest.add(arm);
  part(ICO1, flip, [0.08, -0.25, 0.22], [0.22, 0.45, 0.34], [0.5, 0, 0.3], arm);
  const board = new THREE.Group();
  board.position.set(0.16, -0.18, 0.62);
  board.rotation.set(-0.75, 0.55, 0);
  arm.add(board);
  part(BOX, C(0x8b6b4a), [0, 0, 0], [0.5, 0.66, 0.04], [0, 0, 0], board);
  part(
    BOX,
    C(0xf4efe4),
    [0, -0.03, 0.025],
    [0.42, 0.54, 0.01],
    [0, 0, 0],
    board,
  );
  part(
    BOX,
    C(0x9aa1a5),
    [0, 0.31, 0.035],
    [0.18, 0.06, 0.04],
    [0, 0, 0],
    board,
  );
  for (let k = 0; k < 4; k++)
    part(
      BOX,
      C(0x7d8a84),
      [-0.03, 0.14 - k * 0.1, 0.032],
      [0.3, 0.018, 0.005],
      [0, 0, 0],
      board,
    );
  const mesh = skinRig(root, [body, chest, head, nose, arm]);
  let t0 = 0,
    hmph = 0;
  return {
    root,
    body,
    chest,
    head,
    nose,
    arm,
    mesh,
    kind: "weighmaster",
    // idle: breathing, nose wiggle, an occasional slow look at the clipboard. hmph(): a toy reaction.
    update(dt: number) {
      const t = (t0 += dt);
      const br = Math.sin(t * 1.6);
      chest.scale.set(1 + br * 0.02, 1 + br * 0.03, 1 + br * 0.02);
      body.scale.y = 1 + br * 0.01;
      nose.rotation.x =
        Math.sin(t * 2.6) * 0.09 +
        Math.sin(t * 5.3) * 0.03 +
        (hmph > 0 ? Math.sin(hmph * 30) * 0.25 : 0);
      nose.rotation.z = Math.sin(t * 1.9) * 0.06;
      const g = (t % 9) / 9,
        w =
          THREE.MathUtils.smoothstep(g, 0.6, 0.68) *
          (1 - THREE.MathUtils.smoothstep(g, 0.86, 0.94));
      head.rotation.set(
        w * 0.4 - (hmph > 0 ? 0.15 * Math.sin(hmph * 5) : 0),
        w * 0.6 + Math.sin(t * 0.37) * 0.1 * (1 - w),
        0,
      );
      arm.rotation.x = -w * 0.25;
      hmph = Math.max(0, hmph - dt);
    },
    hmph() {
      hmph = 0.6;
    },
    dispose() {
      root.parent?.remove(root);
      disposeTree(root);
    },
  };
}
