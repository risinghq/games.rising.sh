// Pamela: hops the north fence, ambles to her spot, and grazes with her head down and her bell tinkling.
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";
import type { MischiefPamelaVisit } from "../../sim/state.js";
import type { Stage } from "./stage.js";
import { SPEED } from "./motion.js";

export function pamelaSync(stage: Stage, v: MischiefPamelaVisit, dt: number) {
  const a =
    stage.actors.get("pamela") ||
    stage.actor("pamela", "pamela", ENTRY.pamela.from, v, {
      speed: SPEED.trot,
    });
  a.spot = v;
  const here = stage.step(a, v.x, v.z, a.state === "here" ? 0.5 : a.speed, dt);
  if (here) a.state = "here";
  stage.place(a);
  a.rig.animate(dt, a.vel, { sniff: here, happy: !here });
}
