import * as THREE from "three";
import { lerp, damp, M, C, part, mergeLocal, CYL8 } from "../kit.js";
import { GIANT_X, GIANT_Z } from "./constants.js";
import type { GiantContext } from "./types.js";

const LID_REST_Y = 0.56;
const LID_OPEN_X = 0.24;
const LID_OPEN_Y = 0.44;
const LID_OPEN_TILT = -0.5;
const LID_POP_HEIGHT = 0.14;
const LID_POP_SECONDS = 0.3;

export interface Tin {
  /** The player's tap, step 1 and up slides the lid off. It stays off while the tin shows. */
  tap(step: number): void;
  /** The tin pops open as the seed starts. */
  pop(): void;
  sync(stage: string, deltaTime: number): void;
}

/** Grandpa's tin on a stump, the first thing in the corner. */
export function createTin({ root, groundY }: GiantContext): Tin {
  const tin = new THREE.Group();
  tin.position.set(GIANT_X + 0.9, groundY, GIANT_Z - 0.6);
  root.add(tin);
  part(CYL8, C(0x8b6b4a), [0, 0.18, 0], [0.32, 0.36, 0.32], [0, 0, 0], tin);
  part(
    CYL8,
    M(0x6f8b7b, { metalness: 0.4, roughness: 0.4 }),
    [0, 0.45, 0],
    [0.17, 0.18, 0.17],
    [0, 0, 0],
    tin,
  );
  mergeLocal(tin);
  // The lid is added after the merge so it stays its own mesh and can move.
  const lid = part(
    CYL8,
    M(0xb9a07a, { metalness: 0.5, roughness: 0.35 }),
    [0, LID_REST_Y, 0],
    [0.18, 0.04, 0.18],
    [0, 0, 0],
    tin,
  );

  let step = 0;
  let popLeft = 0;
  let open = 0;

  return {
    tap(tapStep) {
      step = Math.max(step, tapStep);
    },
    pop() {
      popLeft = LID_POP_SECONDS;
    },
    sync(stage, deltaTime) {
      tin.visible = stage === "tin";
      if (stage !== "tin") step = 0;
      open = lerp(open, step >= 1 ? 1 : 0, damp(deltaTime, 10));
      popLeft = Math.max(0, popLeft - deltaTime);
      const pop = (popLeft / LID_POP_SECONDS) * LID_POP_HEIGHT;
      lid.position.set(
        lerp(0, LID_OPEN_X, open),
        lerp(LID_REST_Y, LID_OPEN_Y, open) + pop,
        0,
      );
      lid.rotation.z = LID_OPEN_TILT * open;
    },
  };
}
