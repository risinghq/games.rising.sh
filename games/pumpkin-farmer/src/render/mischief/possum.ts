// The possum: out of the corn, sees Biscuit, keels over in the aisle; the joeys hop off and sit beside her.
import type * as THREE from "three";
import { PI } from "../kit.js";
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";
import type { MischiefVisit } from "../../sim/state.js";
import type { Actor, Stage } from "./stage.js";
import { SPEED, lookK } from "./motion.js";

export function createPossum(stage: Stage, root: THREE.Group) {
  function joeysOff(a: Actor) {
    a.joeys = (a.rig.joeys || []).map((j, i) => {
      root.attach(j.root);
      j.root.position.set(
        a.pos.x + 0.35 + i * 0.32,
        stage.ground(a.pos.x, a.pos.z),
        a.pos.z + 0.45 - i * 0.1,
      );
      j.root.rotation.set(0, PI + 0.3 - i * 0.6, 0);
      j.root.scale.setScalar(0.5 * 1.25);
      return j;
    });
  }
  // She comes back to life and the joeys climb back on.
  function joeysOn(a: Actor) {
    for (const j of a.joeys || []) {
      a.rig.body.add(j.root);
      j.root.position.set(j.i ? 0.21 : -0.2, j.base, j.i ? -0.27 : -0.25);
      j.root.rotation.set(0.15, j.i ? -0.35 : 0.35, j.i ? -0.15 : 0.15);
      j.root.scale.setScalar(0.5);
    }
    a.joeys = null;
  }
  stage.onLeave.possum = joeysOn;
  return {
    sync(v: MischiefVisit, dt: number) {
      const a =
        stage.actors.get("possum") ||
        stage.actor("possum", "possum", ENTRY.possum.from, v, {
          speed: SPEED.walk,
        });
      const r = a.rig,
        here = a.state === "here" || stage.step(a, v.x, v.z, a.speed, dt);
      if (here && a.state !== "here") {
        a.state = "here";
        a.k = 0;
        joeysOff(a);
      }
      a.k = here ? Math.min(1, a.k + dt / 0.4) : 0; // keeling over takes 0.4 s
      stage.place(a, here ? 0.18 * a.k : 0);
      r.root.rotation.z = (PI / 2) * a.k;
      r.animate(dt, here ? 0 : a.vel, here ? { armsFixed: true } : {});
      if (here) {
        r.legs.forEach((l) => (l.rotation.x = 0.2));
        r.arms?.forEach((x) => (x.rotation.x = -0.3));
      }
      const k = lookK(a, dt, 2);
      for (const [i, j] of (a.joeys || []).entries()) {
        j.animate(dt, 0, {
          wave: i === 0 && k >= 0,
          look: Math.sin((a.t += dt * 0.5)) * 0.4,
        });
      }
    },
  };
}
