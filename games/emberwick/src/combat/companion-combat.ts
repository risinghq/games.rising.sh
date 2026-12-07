import { clamp, pick, rnd } from "../core/shared.js";
import { scene } from "../world/scene.js";
import { UG } from "../under/state.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { G } from "../state.js";
import type { RulesEnemy } from "./enemy-core/types.js";
import { COMBAT } from "./enemy-core/state-stats.js";
import { hurtEnemy } from "./enemy-core/enemy-damage.js";
import { hurtPlayer } from "./player-damage.js";
import { AUDIO } from "../audio/audio.js";

// ---- Brakka and Elowen join in ----------------------------------------------------------------------------------------------
function nearestEnemy(x: number, z: number, maxD: number): RulesEnemy | null {
  let best: RulesEnemy | null = null,
    bd = maxD;
  for (const e of COMBAT.enemies) {
    if (!e.alive || (e.boss && !e.vulnerable)) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
export function updateCompanionFight(dt: number, _t: number): void {
  const brakka: Character | undefined = PARTY[1],
    elowen: Character | undefined = PARTY[2];
  if (!brakka || COMBAT.calm) {
    if (brakka) brakka.fightTarget = null;
    return;
  }
  // Brakka wades in once his axe carries fire
  if (G.flags.axeKindled) {
    const e = nearestEnemy(player.x, player.z, 7.5);
    brakka.fightTarget = e;
    brakka.atkT = (brakka.atkT || 0) - dt;
    if (
      e &&
      Math.hypot(e.x - brakka.x, e.z - brakka.z) < 1.5 &&
      brakka.atkT <= 0
    ) {
      brakka.atkT = 1.15;
      brakka.swingT = 0.4;
      hurtEnemy(e, 1.5);
      e.stag = 0.4;
      AUDIO.thud?.();
      for (let i = 0; i < 10; i++)
        PS.a.spawn(
          e.x,
          e.y + 0.4,
          e.z,
          rnd(-2, 2),
          rnd(0.5, 2),
          rnd(-2, 2),
          0.4,
          0.1,
          0.02,
          _pc.set(0xffa040),
          1.3,
          0,
          { shape: 2 },
        );
    }
  } else brakka.fightTarget = null;
  // Elowen's staff speaks in starlight
  if (elowen) {
    elowen.boltT = (elowen.boltT || 0) - dt;
    const e = nearestEnemy(elowen.x, elowen.z, 10);
    if (e && elowen.boltT <= 0 && elowen.rig.orb && elowen.rig.item) {
      elowen.boltT = 1.7;
      elowen.castT = 0.45;
      elowen.rig.item.updateWorldMatrix(true, false);
      const o = elowen.rig.orb
        .clone()
        .applyMatrix4(elowen.rig.item.matrixWorld);
      COMBAT.decals.push({ bolt: true, x: o.x, y: o.y, z: o.z, e, t: 0 });
      AUDIO.bolt?.();
    }
  }
}
export function updateDecals(dt: number): void {
  for (let i = COMBAT.decals.length - 1; i >= 0; i--) {
    const d = COMBAT.decals[i];
    if (!d) continue;
    if ("bolt" in d) {
      const e = d.e,
        tx = e.x,
        ty = e.y + 0.5,
        tz = e.z,
        dx = tx - d.x,
        dy = ty - d.y,
        dz = tz - d.z,
        L = Math.hypot(dx, dy, dz),
        st = Math.min(L, 16 * dt);
      d.x += (dx / (L || 1)) * st;
      d.y += (dy / (L || 1)) * st;
      d.z += (dz / (L || 1)) * st;
      for (let k = 0; k < 3; k++)
        PS.a.spawn(
          d.x + rnd(-0.05, 0.05),
          d.y,
          d.z + rnd(-0.05, 0.05),
          0,
          0,
          0,
          0.25,
          0.16,
          0.02,
          _pc.set(pick([0x9ae8ff, 0xffffff, 0xc8f0ff])),
          1.5,
          0,
          { shape: 2, ly: UG.zone ? 1 : 0 },
        );
      d.t += dt;
      if (L < 0.35 || !e.alive || d.t > 2) {
        if (e.alive && L < 0.6) {
          hurtEnemy(e, 1);
          e.stag = Math.max(e.stag, 0.25);
        }
        COMBAT.decals.splice(i, 1);
      }
      continue;
    }
    d.t += dt;
    if (d.mesh) {
      const u = clamp(d.t / d.warn, 0, 1);
      d.mesh.scale.setScalar(d.r * (0.3 + 0.7 * u));
      d.mesh.material.opacity = 0.25 + 0.55 * u;
      if (d.t >= d.warn && !d.fired) {
        d.fired = true;
        if (Math.hypot(player.x - d.x, player.z - d.z) < d.r)
          hurtPlayer(d.dmg, d);
        for (let k = 0; k < 30; k++)
          PS.n.spawn(
            d.x + rnd(-d.r, d.r) * 0.7,
            d.y + 0.1,
            d.z + rnd(-d.r, d.r) * 0.7,
            rnd(-1, 1),
            rnd(2, 5),
            rnd(-1, 1),
            rnd(0.5, 0.9),
            0.3,
            0.6,
            _pc.set(0x120a1a),
            0.8,
            0,
            { grav: 4 },
          );
        AUDIO.slam?.();
      }
      if (d.t > d.warn + 0.4) {
        scene.remove(d.mesh);
        d.mesh.material.dispose();
        COMBAT.decals.splice(i, 1);
      }
    }
  }
}
