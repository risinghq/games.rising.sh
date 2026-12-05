// The otter: floats in on her back with her pup on her chest and rocks on the swell; Biscuit runs to the shore and barks.
import { lerp, damp } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY, PLACES } from "../../sim/layout.js";
import type { MischiefVisit } from "../../sim/state.js";
import type { Biscuit } from "./biscuit.js";
import type { Stage } from "./stage.js";
import { SPEED, lookK } from "./motion.js";

export function otterSync(
  stage: Stage,
  biscuit: Biscuit,
  v: MischiefVisit,
  dt: number,
) {
  const a =
    stage.actors.get("otter") ||
    stage.actor("otter", "otter", ENTRY.otter.from, v, {
      speed: SPEED.float,
      to: ENTRY.otter.to,
    });
  const here = stage.step(a, v.x, v.z, a.speed, dt);
  stage.float(a, (a.t += dt));
  a.rig.root.rotation.x = lerp(a.rig.root.rotation.x, -1.25, damp(dt, 3)); // on her back
  const k = lookK(a, dt);
  a.rig.animate(dt, 0, { wave: k >= 0 });
  const dog = here ? biscuit.take("otter") : null;
  if (!dog) return;
  const at = biscuit.to(PLACES.beach.x0 + 1.4, v.z - 0.2, dt, SPEED.run, {
    face: v,
  });
  if (at && Math.random() < dt * 1.5) dog.trick("bark");
}
