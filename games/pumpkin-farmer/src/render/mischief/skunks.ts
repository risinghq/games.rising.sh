// The skunks: a mom and two kits, single file from the west fence, lie down in the sail's shadow with their tails up like parasols.
import { PI } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";
import type { MischiefVisit } from "../../sim/state.js";
import type { Stage } from "./stage.js";
import { SPEED, lookK } from "./motion.js";

const FAMILY: [string, number, number][] = [
  ["skunk", 0, 0],
  ["kit1", 0.55, 0.35],
  ["kit2", -0.5, 0.42],
];

export function skunksSync(stage: Stage, v: MischiefVisit, dt: number) {
  FAMILY.forEach(([key, dx, dz], i) => {
    const a =
      stage.actors.get(key) ||
      stage.actor(
        key,
        key,
        { x: ENTRY.skunks.from.x - i * 0.9, z: ENTRY.skunks.from.z },
        v,
        { speed: SPEED.walk },
      );
    const here = stage.step(a, v.x + dx, v.z + dz, a.speed, dt);
    a.k = here ? Math.min(1, a.k + dt / 0.6) : 0;
    stage.place(a, -0.05 * a.k);
    a.rig.animate(dt, here ? 0 : a.vel, {});
    a.rig.root.rotation.x = (PI / 2.6) * a.k; // lying down, nose to the ground
    const k = lookK(a, dt);
    a.rig.tail.rotation.x =
      -1.4 * a.k + (k >= 0 ? Math.sin(k * PI * 4) * 0.25 : 0); // the tail up, a parasol
  });
}
