import type * as THREE from "three";
import { CRAWLER_LEGS } from "../game/three/model-kit";
import { instance, unitDef, unitScale } from "../game/three/models";
import { setVariant } from "../game/three/materials";
import { HOVER_H } from "../game/three/view";
import { UNITS } from "../sim/balance";
import type { Faction, UnitKind } from "../sim/types";
import type { Glows } from "./glows";
import { AIR_Y, fwd, LASER_TINT, quat, shots, v3, type Model } from "./model";

// the Flak Crawler's gait (render/entities/): stride length (tiles), swing (rad), foot lift
const LEG_CYCLE = 0.6;
const LEG_SWING = 0.32;
const LEG_LIFT = 0.07;

/** Any unit but the squads, the Condor and the Goliath: hulls, turrets, rotors, legs. */
export function vehicle(kind: UnitKind, f: Faction, glows: Glows): Model {
  const u = UNITS[kind];
  const m = instance(unitDef(kind, f));
  m.root.scale.setScalar(unitScale(kind));
  const air = u.domain === "air";
  const armed = u.targets !== "none" && !u.heal;
  const legs = !!m.parts[CRAWLER_LEGS[0]!.name];
  const anims = air
    ? [
        "Hover",
        "Fly",
        "Bank",
        ...(armed ? ["Fire"] : []),
        ...(u.heal ? ["Repair"] : []),
        "Wreck",
      ]
    : [
        legs ? "Walk" : "Drive",
        "Idle",
        ...(kind === "harvester" ? ["Haul"] : []),
        ...(m.turret ? ["Aim"] : []),
        ...(armed ? ["Fire"] : []),
        "Wreck",
      ];
  let aim = 0;
  let recoil = 0;
  let face = 0;
  let bank = 0;
  let pitch = 0;
  let gait = 0;
  let amp = 0;
  let burnt = false;
  const fire = shots();
  const laser = u.dmgType === "laser";

  /** Where a shot leaves (world), and which way the barrel points. */
  const muzzle = (): THREE.Vector3 => {
    const from = m.turret ?? m.body;
    from.updateWorldMatrix(true, false);
    from.getWorldQuaternion(quat);
    fwd.set(0, 0, -1).applyQuaternion(quat);
    return from.localToWorld(v3.set(...m.def.muzzle));
  };

  return {
    root: m.root,
    anims,
    step(anim, t, dt) {
      const wreck = anim === "Wreck";
      if (wreck !== burnt) {
        burnt = wreck;
        setVariant(m.root, burnt ? "burnt" : "normal");
      }
      let speed = 0;
      let turn = 0;
      let aimAt = 0;
      if (
        anim === "Drive" ||
        anim === "Walk" ||
        anim === "Haul" ||
        anim === "Fly"
      )
        speed = u.speed;
      if (anim === "Bank") {
        // weaving: turning one way, then the other
        speed = u.speed * 0.7;
        turn = Math.sin(t * 0.9) * 1.3;
      }
      if (anim === "Aim")
        aimAt = [0.9, -0.7, 0.25, -1.5, 1.6][Math.floor(t / 2.2) % 5]!;
      if (anim === "Fire") aimAt = m.turret ? 0.35 : 0;
      face += turn * dt;
      aim += (aimAt - aim) * (1 - Math.exp(-dt * 4));
      if (
        anim === "Fire" &&
        fire(t, Math.min(2, Math.max(0.3, u.shotInterval ?? 0.5)))
      ) {
        recoil = 1;
        const at = muzzle();
        if (laser) glows.beam(at, fwd, 2.4, LASER_TINT[f]);
        else
          glows.flash(
            at,
            kind === "mastodon" || kind === "mortar" ? 0.55 : 0.38,
          );
      }
      recoil = Math.max(0, recoil - dt * 6);

      const k = 1 - Math.pow(0.002, dt);
      if (air) {
        if (wreck) m.root.position.y = 0;
        else m.root.position.y = AIR_Y + Math.sin(t / 0.38) * 0.06;
        // bank into turns, nose down when moving fast (render/entities.ts)
        bank += (Math.max(-0.6, Math.min(0.6, -turn * 0.35)) - bank) * k;
        pitch += (Math.max(-0.25, -speed * 0.05) - pitch) * k;
        if (wreck) m.body.rotation.set(0.12, -face, 0.22);
        else m.body.rotation.set(pitch, -face, bank);
      } else {
        m.root.position.y =
          u.hover && !wreck ? HOVER_H + Math.sin(t / 0.3) * 0.02 : 0;
        // the engine's rumble on the move
        const rumble =
          speed > 0 && !legs && !u.hover ? Math.sin(t * 47) * 0.004 : 0;
        m.body.position.y = rumble;
        m.body.rotation.set(rumble * 2, -face, wreck ? 0.05 : 0);
      }
      if (m.turret) {
        m.turret.rotation.y = -aim;
        const kick = recoil * (kind === "mastodon" ? 0.08 : 0.05);
        const at = m.def.mount;
        m.turret.position.set(
          at[0] + Math.sin(-aim) * kick,
          at[1],
          at[2] + Math.cos(-aim) * kick,
        );
      }
      if (legs) {
        // an alternating tripod gait whose feet keep pace with the ground (render/entities.ts walk)
        amp += ((speed > 0 ? 1 : 0) - amp) * (1 - Math.exp(-dt * 8));
        gait += ((speed * dt) / LEG_CYCLE) * Math.PI * 2;
        for (const leg of CRAWLER_LEGS) {
          const p = m.parts[leg.name]!;
          const ph = gait + leg.tripod * Math.PI;
          p.rotation.y = leg.side * Math.sin(ph) * LEG_SWING * amp;
          p.position.y =
            m.def.parts![leg.name]!.at[1] +
            Math.max(0, Math.cos(ph)) * LEG_LIFT * amp;
        }
      }
      if (!wreck)
        for (const r of m.rotors) r.obj.rotation[r.axis] += r.speed * dt;
      if (m.cargo) m.cargo.visible = anim === "Haul";
      if (anim === "Repair" && fire(t, 0.12)) {
        // the repair beam, down onto whatever it is mending
        m.body.updateWorldMatrix(true, false);
        const at = m.body.localToWorld(v3.set(...m.def.muzzle));
        const len = at.y - 0.05;
        glows.beam(at, fwd.set(0, -1, 0), len, 0x7dff9a, 0.018);
        glows.flash(v3.set(at.x, 0.06, at.z), 0.5, 0x7dff9a, 0.2);
      }
      return [Math.sin(face) * speed, -Math.cos(face) * speed];
    },
  };
}
