// Biscuit digs up Grandpa's old biscuit tin and sits by it until you look. The tin is rusty red with a cream label band and a lid that pops off.
import * as THREE from "three";
import { PI, part, M, CYL } from "../kit.js";
import type { MischiefVisit } from "../../sim/state.js";
import type { Biscuit } from "./biscuit.js";
import { SPEED, lookK } from "./motion.js";

export function createDig(root: THREE.Group, biscuit: Biscuit) {
  const tin = new THREE.Group();
  part(
    CYL,
    M(0x9a4a32, { roughness: 0.8 }),
    [0, 0.12, 0],
    [0.22, 0.24, 0.22],
    [0, 0, 0],
    tin,
  );
  part(CYL, M(0xe8dcc0), [0, 0.12, 0], [0.225, 0.09, 0.225], [0, 0, 0], tin);
  const lid = part(
    CYL,
    M(0x7d3a27, { roughness: 0.7 }),
    [0, 0.255, 0],
    [0.235, 0.035, 0.235],
    [0, 0, 0],
    tin,
  );
  tin.visible = false;
  root.add(tin);
  const peek = { look: -1 }; // the lid, after a ✦ tap
  return {
    /** A ✦ tap: the lid pops (after the camera's glide). */
    look() {
      peek.look = 0;
    },
    sync(v: MischiefVisit, dt: number) {
      const fresh = biscuit.by !== "dig",
        b = biscuit.take("dig");
      if (!b) return;
      // He has been at it since dawn: the ✦ goes up with the dig, so a tap at once must find him there, not trotting over.
      if (fresh) biscuit.dog.pos.set(v.x, 0, v.z);
      const at = biscuit.to(v.x, v.z, dt, SPEED.trot, {
        sit: true,
        face: { x: v.x, z: v.z - 1 },
      });
      tin.visible = at;
      tin.position.set(v.x - 0.4, 0, v.z + 0.35); // in front of him, as the camera sees it
      const k = lookK(peek, dt);
      lid.position.y =
        0.255 + (k >= 0 ? Math.sin(Math.min(1, k * 2) * PI) * 0.35 : 0);
      lid.rotation.z = k >= 0 ? k * 2.5 : 0;
    },
    /** No dig today: the tin goes and Biscuit is his own again. */
    hide() {
      tin.visible = false;
      biscuit.free("dig");
    },
  };
}
export type Dig = ReturnType<typeof createDig>;
