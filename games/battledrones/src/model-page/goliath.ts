import {
  GoliathRig,
  type GoliathGun,
  type GoliathPose,
} from "../game/three/goliath";
import { unitScale } from "../game/three/models";
import { GOLIATH, UNITS } from "../sim/balance";
import type { Faction } from "../sim/types";
import type { Glows } from "./glows";
import { lerp } from "../core/ease";
import { fwd, LASER_TINT, quat, shots, smooth, v3, type Model } from "./model";

export const IDLE_POSE: GoliathPose = {
  dt: 0,
  speed: 0,
  lower: 0,
  spikes: 0,
  unfold: 0,
  yaw: 0,
  pitch: 0,
  droop: 0,
  pods: 0,
  eye: 1,
  hang: 0,
  crane: 0,
  look: 0,
};

/** The Goliath: walking, anchoring, every weapon firing, knocked offline and rebooting, and in love. */
export function goliath(f: Faction, glows: Glows): Model {
  const rig = new GoliathRig(f);
  rig.root.scale.setScalar(unitScale("goliath"));
  const W = GOLIATH.weapons;
  // each weapon system on its own clock, its pair of guns taking turns
  const guns: GunClock[] = [
    {
      every: W.cannons.shotInterval!,
      guns: ["cannonL", "cannonR"],
      i: 0,
      fire: shots(),
    },
    {
      every: W.mortars.shotInterval!,
      guns: ["podL", "podR"],
      i: 0,
      fire: shots(),
    },
    { every: W.mg.shotInterval!, guns: ["mgL", "mgR"], i: 0, fire: shots() },
    { every: W.laser.shotInterval!, guns: ["eye"], i: 0, fire: shots() },
  ];
  const hearts = shots();
  // anchoring: dig in, work a while with the crane slewing, pack up, stand
  const A = GOLIATH.anchorTime;
  const P = GOLIATH.packTime;
  const HOLD = 5;
  return {
    root: rig.root,
    anims: ["Walk", "Stand", "Anchor", "Fire", "Damaged", "Reboot", "Love"],
    step(anim, t, dt) {
      const p: GoliathPose = { ...IDLE_POSE, dt: dt * 1000 };
      let speed = 0;
      if (anim === "Walk") speed = p.speed = UNITS.goliath.speed;
      if (anim === "Stand") p.look = Math.sin(t * 0.5) * 0.45;
      if (anim === "Anchor") anchorPose(p, t % (A + HOLD + P + 2), A, P, HOLD);
      if (anim === "Fire") {
        p.yaw = Math.sin(t * 0.45) * 0.45;
        rig.update(p);
        for (const g of guns) if (g.fire(t, g.every)) shoot(rig, g, f, glows);
      }
      if (anim === "Damaged")
        Object.assign(p, { droop: 1, pods: -0.45, eye: 0 });
      if (anim === "Reboot") rebootPose(p, t % 6);
      if (anim === "Love") {
        Object.assign(p, {
          love: 1,
          hug: 0.8 + Math.sin(t * 1.2) * 0.2,
          nod: -0.1 + Math.sin(t * 1.6) * 0.06,
        });
        if (hearts(t, 0.55)) heart(rig, glows);
      }
      if (anim !== "Fire") rig.update(p);
      return [0, -speed];
    },
  };
}

/** A weapon system on its own clock, its guns taking turns. */
interface GunClock {
  every: number;
  guns: GoliathGun[];
  i: number;
  fire: ReturnType<typeof shots>;
}

/** Anchoring at `c` s into its loop: dig in over `a`, work `hold` with the crane slewing, pack up over `pack`, stand. */
function anchorPose(
  p: GoliathPose,
  c: number,
  a: number,
  pack: number,
  hold: number,
): void {
  const k =
    c < a ? c / a : c < a + hold ? 1 : Math.max(0, 1 - (c - a - hold) / pack);
  p.lower = smooth(k * 1.4);
  p.spikes = k;
  p.unfold = smooth((k - 0.3) / 0.7);
  p.crane = c > a && c < a + hold ? Math.sin((c - a) * 1.1) * 0.9 : 0;
}

/** The system's next gun fires: its kick, and a beam from the eye or a muzzle flash. */
function shoot(rig: GoliathRig, g: GunClock, f: Faction, glows: Glows): void {
  const gun = g.guns[g.i++ % g.guns.length]!;
  rig.kick(gun);
  const at = rig.muzzle(gun, v3);
  if (gun === "eye") {
    rig.j.head.getWorldQuaternion(quat);
    glows.beam(
      at,
      fwd.set(0, -0.12, -1).normalize().applyQuaternion(quat),
      3,
      LASER_TINT[f],
      0.035,
    );
  } else
    glows.flash(
      at,
      gun.startsWith("mg") ? 0.3 : gun.startsWith("pod") ? 0.6 : 0.7,
    );
}

/** Rebooting at `c` s into its loop: the weapons come back one by one, the eye flickering on, the mortar tubes cycling. */
function rebootPose(p: GoliathPose, c: number): void {
  const k = smooth(c / 3);
  p.droop = 1 - k;
  p.pods =
    c < 3
      ? lerp(-0.45, 0.3, k)
      : 0.3 * (1 - smooth((c - 3) / 1.5)) +
        Math.sin(c * 6) * 0.04 * (c < 4.5 ? 1 : 0);
  p.eye = c < 0.8 ? 0 : c < 2 ? (Math.sin(c * 37) > 0.2 ? 1 : 0) : 1;
  p.yaw = c > 3 ? Math.sin((c - 3) * 2) * 0.25 : 0;
}

/** A heart floating up off the Goliath's head. */
function heart(rig: GoliathRig, glows: Glows): void {
  const at = rig.point("head", [(Math.random() - 0.5) * 0.4, 0.3, -0.1], v3);
  glows.flash(
    at,
    0.22,
    [0xff5fa2, 0xff3b6b, 0xff8cc6][Math.floor(Math.random() * 3)]!,
    1.6,
    0.45,
  );
}
