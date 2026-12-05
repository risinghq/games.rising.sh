// Biscuit walks Pamela home (a whistle), the payoff of "my dog's a hero". She grazes on, unbothered, while he sprints into
// the camera's frame, runs a lap round her, and they trot to the fence together. From far off he enters from just outside
// the close frame, so the whole thing takes about 4 s on screen.
import type { Biscuit } from "./biscuit.js";
import type { Stage } from "./stage.js";
import { SPEED } from "./motion.js";

const HERD_FROM = 8; // a whistled Biscuit runs in from at most this far (just outside the frame)

export function createHerd(stage: Stage, biscuit: Biscuit) {
  let herd: { off?: boolean; t: number; met?: number } | null = null;
  return {
    start() {
      herd = { t: 0 };
    },
    get running() {
      return herd !== null;
    },
    /** Pamela stays on stage until Biscuit has come for her. */
    get keepsPamela() {
      return herd !== null && !herd.off;
    },
    sync(dt: number) {
      const h = herd,
        a = stage.actors.get("pamela"),
        b = biscuit.take("herd");
      if (!h) return;
      if (!a || !b) {
        herd = null;
        biscuit.free("herd");
        return;
      }
      const dog = biscuit.dog;
      if (h.t === 0) {
        const dx = dog.pos.x - a.pos.x,
          dz = dog.pos.z - a.pos.z,
          d = Math.hypot(dx, dz);
        if (d > HERD_FROM)
          dog.pos.set(
            a.pos.x + (dx / d) * HERD_FROM,
            0,
            a.pos.z + (dz / d) * HERD_FROM,
          );
      }
      h.t += dt;
      if (h.met == null) {
        if (biscuit.to(a.pos.x + 0.9, a.pos.z + 0.3, dt, SPEED.run) || h.t > 6)
          h.met = h.t;
        stage.place(a);
        a.rig.animate(dt, 0, { sniff: true });
        return;
      }
      const k = h.t - h.met;
      if (k < 1.2) {
        // a lap round her: home, you
        biscuit.to(
          a.pos.x + Math.cos(k * 5.2) * 0.9,
          a.pos.z + Math.sin(k * 5.2) * 0.9,
          dt,
          SPEED.run,
        );
        stage.place(a);
        a.rig.animate(dt, 0, { look: Math.sin(k * 6) * 0.4 });
        return;
      }
      h.off = true;
      if (a.state !== "out") stage.leave("pamela");
      biscuit.to(a.pos.x + 0.6, a.pos.z - 0.6, dt, SPEED.trot);
      if (!stage.actors.has("pamela") || k > 10) {
        herd = null;
        biscuit.free("herd");
      }
    },
  };
}
