import * as THREE from "three";
import { instance, unitDef, unitScale } from "../game/three/models";
import { setVariant } from "../game/three/materials";
import { baySeats, SquadRig, type BotKind } from "../game/three/infantry";
import { UNITS } from "../sim/balance";
import type { Faction } from "../sim/types";
import { lerp } from "../core/ease";
import { AIR_Y, smooth, type Model } from "./model";

/** The Condor: two squads seated in its bay, coming down low to drop its ramp. */
export function condor(f: Faction): Model {
  const c = instance(unitDef("condor", f));
  const s = unitScale("condor");
  c.root.scale.setScalar(s);
  const bay = new THREE.Group();
  bay.scale.setScalar(1 / s);
  c.body.add(bay);
  const riders = (["trooper", "rocket-squad"] as BotKind[]).map((k, side) => {
    const r = new SquadRig(k, f, 30 + side);
    r.seat(baySeats(k, side, s));
    bay.add(r.root);
    return r;
  });
  let burnt = false;
  let face = 0;
  let bank = 0;
  return {
    root: c.root,
    anims: ["Hover", "Drop", "Fly", "Bank", "Wreck"],
    step(anim, t, dt) {
      const wreck = anim === "Wreck";
      if (wreck !== burnt) {
        burnt = wreck;
        setVariant(c.root, burnt ? "burnt" : "normal");
      }
      bay.visible = !wreck;
      // Drop: down low, the ramp opens and the riders stand up facing it, then it closes and climbs away
      const d = anim === "Drop" ? t % 8 : 0;
      const low =
        anim === "Drop" ? smooth(d / 1.5) * (1 - smooth((d - 6.5) / 1.5)) : 0;
      const ramp =
        anim === "Drop"
          ? smooth((d - 1.3) / 1.2) * (1 - smooth((d - 5.2) / 1.2))
          : 0;
      const speed =
        anim === "Fly"
          ? UNITS.condor.speed
          : anim === "Bank"
            ? UNITS.condor.speed * 0.7
            : 0;
      const turn = anim === "Bank" ? Math.sin(t * 0.9) * 1.2 : 0;
      face += turn * dt;
      bank +=
        (Math.max(-0.6, Math.min(0.6, -turn * 0.35)) - bank) *
        (1 - Math.pow(0.002, dt));
      c.root.position.y = wreck
        ? 0
        : lerp(AIR_Y + 0.25, 0.62, low) + Math.sin(t / 0.38) * 0.05 * (1 - low);
      if (wreck) c.body.rotation.set(0.1, -face, 0.25);
      else c.body.rotation.set(-speed * 0.04, -face, bank);
      c.ramp!.rotation.x = ramp * c.def.ramp!.open;
      if (!wreck)
        for (const r of c.rotors) r.obj.rotation[r.axis] += r.speed * dt;
      for (const r of riders)
        r.update({
          dt: dt * 1000,
          speed: 0,
          aim: 0,
          pitch: 0,
          alive: r.spec.n,
          ready: ramp,
        });
      return [Math.sin(face) * speed, -Math.cos(face) * speed];
    },
    dispose: () => riders.forEach((r) => r.dispose()),
  };
}
