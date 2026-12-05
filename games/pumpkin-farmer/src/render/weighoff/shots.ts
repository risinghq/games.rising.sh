import type { Kit } from "../types.js";
import { GX, GZ, LIFT, PORCH, SC } from "./constants.js";

// camera shots per step: look-at x, z and the world units that must fit
const SHOTS = {
  eve: [GX + 0.4, GZ + 0.6, 11],
  watch: [GX + 0.6, GZ + 0.8, 13.5],
  dawn: [-9.5, 16.0, 22],
  arrive: [SC.x + 2.2, SC.z - 2.2, 9.5],
  welcome: [SC.x + 2.2, SC.z - 1.2, 11.5],
  lift: [LIFT.x + 0.4, LIFT.z + 1.3, 10.5],
  inspect: [SC.x + 0.2, SC.z - 0.2, 6.2],
  pretty: [-6.4, 17.2, 19],
  weigh: [SC.x + 0.9, SC.z - 0.5, 8.8],
  results: [-11.5, 16.4, 17],
  carve: [PORCH.x - 0.2, PORCH.z + 0.6, 7.5],
  treats: [-13.6, -8.0, 7.6],
  // "Done: light her up": the reveal is the reward, so the camera pushes in on her glowing face for a beat first
  lit: [PORCH.x - 0.1, PORCH.z + 0.5, 4.2],
} satisfies Record<string, [number, number, number]>;
const SHOTS_BY_KEY: Record<string, [number, number, number]> = SHOTS;

export type Shot = (key: string, ms?: number) => void;

/** Glides the camera to a step's shot. A step with no shot leaves the camera alone. */
export function createShots(K: Kit): Shot {
  return (key, ms = 900) => {
    const S = SHOTS_BY_KEY[key];
    if (!S || !K.cam?.glide) return;
    K.cam.glide(S[0], S[1], K.cam.zoomFor(S[2]), ms);
  };
}
