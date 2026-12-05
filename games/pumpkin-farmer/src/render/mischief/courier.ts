// The otter delivers kelp (every kelp event): she floats in to the beach, pats a bundle onto the sand, and floats off.
import { lerp, damp } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY, PLACES } from "../../sim/layout.js";
import type { Stage } from "./stage.js";
import { SPEED } from "./motion.js";

export function createCourier(stage: Stage) {
  let run: { t: number } | null = null;
  return {
    start() {
      run ??= { t: 0 };
    },
    sync(dt: number) {
      if (!run) return;
      run.t += dt;
      const k = PLACES.kelp,
        a =
          stage.actors.get("courier") ||
          stage.actor(
            "courier",
            "otter",
            ENTRY.otter.from,
            { x: k.x + 1.6, z: k.z },
            { speed: SPEED.float, to: ENTRY.otter.to },
          );
      if (run.t > 7 && a.state !== "out") stage.leave("courier");
      if (a.state !== "out") stage.step(a, k.x + 1.6, k.z, a.speed, dt);
      stage.float(a, run.t);
      a.rig.root.rotation.x = lerp(a.rig.root.rotation.x, -1.25, damp(dt, 3));
      a.rig.animate(dt, 0, { cheer: run.t > 4 && run.t < 5.5 });
      if (run.t > 12) run = null;
    },
    get running() {
      return run !== null;
    },
  };
}
