// Gran's washing line by the cottage: two posts, a line, a tea towel, and (until Pamela gets it) her good purple shawl.
import * as THREE from "three";
import { PI, part, C, M, CYL, BOX, mergeLocal } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";

const TEA = 0xefe8da; // a tea towel's cream

export function createWashing(root: THREE.Group) {
  const wash = new THREE.Group(),
    W = ENTRY.spots.washing;
  wash.position.set(W.x, 0, W.z);
  const wood = C(0x8d7458);
  for (const dx of [-1.1, 1.1])
    part(CYL, wood, [dx, 0.6, 0], [0.04, 1.2, 0.04], [0, 0, 0], wash);
  part(
    CYL,
    C(0xd9d2c4),
    [0, 1.13, 0],
    [0.008, 2.2, 0.008],
    [0, 0, PI / 2],
    wash,
  );
  part(BOX, C(TEA), [0.55, 0.95, 0], [0.32, 0.34, 0.02], [0, 0, 0], wash);
  part(
    BOX,
    C(0xb5543f),
    [0.55, 0.86, 0.012],
    [0.32, 0.03, 0.005],
    [0, 0, 0],
    wash,
  );
  mergeLocal(wash);
  const shawl = part(
    BOX,
    M(0x9d86b8),
    [-0.4, 0.88, 0],
    [0.62, 0.5, 0.02],
    [0, 0, 0.04],
    wash,
  );
  root.add(wash);
  return {
    showShawl(on: boolean) {
      shawl.visible = on;
    },
  };
}
