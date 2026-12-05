// The seal: flumps up out of the sea to her spot and lies down; Biscuit sits a metre off, guarding her.
import { PI } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";
import type { MischiefVisit } from "../../sim/state.js";
import type { Biscuit } from "./biscuit.js";
import type { Stage } from "./stage.js";
import { SPEED, lookK } from "./motion.js";

export function sealSync(
  stage: Stage,
  biscuit: Biscuit,
  v: MischiefVisit,
  dt: number,
) {
  const key = `seal:${v.coat || "silver"}`;
  let a = stage.actors.get("seal");
  if (a && a.rigKey !== key) {
    a.rig.root.visible = false;
    stage.actors.delete("seal");
    a = undefined;
  }
  if (!a) {
    a = stage.actor("seal", key, ENTRY.seal.from, v, { speed: SPEED.flump });
    a.rigKey = key;
  }
  const here = a.state === "here" || stage.step(a, v.x, v.z, a.speed, dt);
  if (here) a.state = "here";
  stage.place(a, here ? -0.08 : 0);
  const k = lookK(a, dt, 1.2);
  a.rig.animate(dt, here ? 0 : a.vel, {
    look: here ? Math.sin((a.t += dt)) * 0.4 : 0,
    hop: k >= 0,
    nod: k >= 0,
  });
  a.rig.body.rotation.x = here && k < 0 ? 0.08 : a.rig.body.rotation.x;
  if (k >= 0) a.rig.head.rotation.x = -0.5 * Math.sin(k * PI);
  if (biscuit.take("seal"))
    biscuit.to(v.x - 1.1, v.z - 0.6, dt, SPEED.trot, {
      sit: true,
      face: v,
      happy: false,
    });
}
