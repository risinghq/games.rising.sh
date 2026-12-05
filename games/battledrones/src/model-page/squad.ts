import { SquadRig, type BotKind } from "../game/three/infantry";
import { UNITS } from "../sim/balance";
import type { Faction } from "../sim/types";
import type { Glows } from "./glows";
import { FLASH, shots, v3, type Model } from "./model";

export const BOTS: BotKind[] = ["trooper", "rocket-squad", "sniper"];

/** A squad of robots: marching, weapons up, firing, falling (and standing back up). */
export function squad(kind: BotKind, f: Faction, glows: Glows): Model {
  const rig = new SquadRig(kind, f, 3);
  const u = UNITS[kind];
  const n = u.squad ?? 1;
  const fire = shots();
  return {
    root: rig.root,
    anims: ["March", "Idle", "Aim", "Fire", "Fall"],
    step(anim, t, dt) {
      const speed = anim === "March" ? u.speed : 0;
      const aim = anim === "Aim" || anim === "Fire" ? 1 : 0;
      // Fall: the robots drop one by one as the squad loses HP, then are healed back up
      const alive =
        anim === "Fall"
          ? Math.max(0, n - Math.floor((t % ((n + 2) * 1.4)) / 1.4))
          : n;
      rig.update({ dt: dt * 1000, speed, aim, pitch: 0, alive });
      if (
        anim === "Fire" &&
        fire(t, Math.max(0.25, (u.shotInterval ?? 0.5) / Math.min(n, 3)))
      ) {
        const standing = rig.standing();
        const i = standing[Math.floor(Math.random() * standing.length)];
        const at = i === undefined ? null : rig.fire(i, v3);
        if (at)
          glows.flash(
            at,
            kind === "trooper" ? 0.16 : 0.28,
            kind === "sniper" ? 0xfff4d8 : FLASH,
          );
      }
      return [0, -speed];
    },
    dispose: () => rig.dispose(),
  };
}
