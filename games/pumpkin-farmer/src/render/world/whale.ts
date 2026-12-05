// The growing-season whale (events.js 'whale', design §10): while the event is active a dark back rolls through the
// swell off the bluff and spouts every few seconds, so its pin points at something worth tapping.
import * as THREE from "three";
import { lerp, smooth, C, part, mergeLocal, ICO0, ICO1, CONE } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import type { Stage } from "./stage.js";

const ROLL_SECONDS = 7,
  SPOUT_AT = 1.6;

export function buildWhale({ root }: Stage, K: Kit) {
  const whale = new THREE.Group();
  const skin = C(0x3e4a53),
    belly = C(0x6f7d84);
  part(ICO1, skin, [0, 0, 0], [0.85, 0.42, 2.3], [0, 0, 0], whale);
  part(ICO1, belly, [0, -0.12, 0.25], [0.7, 0.22, 1.7], [0, 0, 0], whale);
  part(CONE, skin, [0, 0.42, -0.85], [0.16, 0.36, 0.3], [-0.55, 0, 0], whale);
  for (const sx of [-1, 1])
    part(
      ICO0,
      skin,
      [sx * 0.55, 0.05, -2.45],
      [0.6, 0.08, 0.32],
      [0, sx * 0.5, 0],
      whale,
    );
  mergeLocal(whale);
  whale.position.set(PLACES.whale.x, -2, PLACES.whale.z);
  whale.rotation.y = 0.5;
  whale.visible = false;
  root.add(whale);

  let rolled = 0;
  return {
    sync(s: State, dt: number) {
      const on = s.events.active.some((e) => e.id === "whale");
      if (!on && !whale.visible) return;
      rolled = on ? rolled + dt : Math.max(rolled, 0) + dt * 2;
      // surface, spout, glide, sink; it finishes its dive when the event ends
      const k = (rolled % ROLL_SECONDS) / ROLL_SECONDS,
        up = smooth(k, 0, 0.18) * (1 - smooth(k, 0.62, 0.85));
      whale.visible = on || up > 0.01;
      whale.position.y = lerp(-2.1, -0.95, up) + Math.sin(rolled * 1.3) * 0.04;
      whale.rotation.x = lerp(0.18, -0.06, up);
      const sp = (rolled - SPOUT_AT) % ROLL_SECONDS;
      if (
        on &&
        sp >= 0 &&
        sp < 0.5 &&
        Math.floor(sp * 12) !== Math.floor((sp - dt) * 12)
      ) {
        const fwd = 1.5;
        K.fx.spout(
          whale.position.x + Math.sin(whale.rotation.y) * fwd,
          -0.6,
          whale.position.z + Math.cos(whale.rotation.y) * fwd,
        );
      }
    },
  };
}
