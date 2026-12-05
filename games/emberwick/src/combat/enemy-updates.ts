import { R, V3, dampA, dampf, pick, rnd } from "../core/shared.js";
import { WATER_Y } from "../core/physics.js";
import { inWorld } from "../core/terrain/height_cache.js";
import { groundAt } from "../core/terrain/ground.js";
import { scene } from "../world/scene.js";
import { LAMPS } from "../reg_b/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { CUT } from "../systems/cutaway.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { COMBAT } from "./enemy-core/state_stats.js";
import { killEnemy } from "./enemy-core/enemy_lifecycle.js";
import { hurtPlayer } from "./player-damage.js";
import { SAFE, safeCircles, updateSpawns } from "./spawning-safe-zones.js";
import { updateCompanionFight, updateDecals } from "./companion-combat.js";
import { updateBoss } from "./boss-fight.js";

// ---- per frame -----------------------------------------------------------------------------------------------------------
const _ep = new V3();
export function updateEnemies(dt: number, t: number): void {
  SAFE.t -= dt;
  updateSpawns(dt);
  const calmNow = COMBAT.calm;
  for (let i = COMBAT.enemies.length - 1; i >= 0; i--) {
    const e = COMBAT.enemies[i];
    e.t += dt;
    if (!e.alive) {
      const dieT = (e.dieT = (e.dieT ?? 0) + dt * 2.5);
      e.g.scale.setScalar(
        Math.max(0.01, 1 - dieT) * (e.boss ? (e.bossScale ?? 1) : 1),
      );
      e.mat.uniforms.uFade.value = Math.max(0, 1 - dieT);
      if (dieT >= 1) {
        scene.remove(e.g);
        e.mat.dispose();
        COMBAT.enemies.splice(i, 1);
      }
      continue;
    }
    if (e.boss) {
      updateBoss(e, dt, t);
      continue;
    }
    const pd = Math.hypot(player.x - e.x, player.z - e.z);
    if ((pd > 80 || (UG.zone && !e.ug)) && !e.ring) {
      killEnemy(e, true);
      continue;
    } // gone below ground: they lose you
    e.fade = Math.min(1, e.fade + dt * 1.5);
    // what it wants: your lantern — unless a wisp is dancing nearby, or it's been told to keep its distance
    let tx = player.x,
      tz = player.z,
      want = true;
    const wisp = MAGIC.wisps.find((w) => Math.hypot(w.x - e.x, w.z - e.z) < 12);
    if (wisp) {
      tx = wisp.x;
      tz = wisp.z;
    }
    if (e.homeward) {
      e.x += 1.6 * dt;
      e.z -= 2.2 * dt;
      e.y += 0.6 * dt;
      e.g.position.set(e.x, e.y, e.z);
      e.mat.uniforms.uT.value = e.t;
      e.mat.uniforms.uFade.value = Math.max(
        0,
        e.mat.uniforms.uFade.value - dt * 0.3,
      );
      if (R() < dt * 8)
        PS.a.spawn(
          e.x,
          e.y + 0.4,
          e.z,
          rnd(-0.3, 0.3),
          rnd(0.2, 0.6),
          rnd(-0.3, 0.3),
          1.2,
          0.14,
          0.02,
          _pc.set(0x9affb0),
          1.2,
          0,
          { shape: 2 },
        );
      continue;
    }
    if (e.ring) {
      const r = e.ring;
      r.a += r.sp * dt;
      tx = r.cx + Math.cos(r.a) * r.r;
      tz = r.cz + Math.sin(r.a) * r.r;
      want = false;
    } else if (calmNow) {
      const a = e.t * 0.4 + e.home.x;
      tx = player.x + Math.cos(a) * 7;
      tz = player.z + Math.sin(a) * 7;
      want = false;
    }
    if ((pd > 26 || CUT.b) && !wisp && !calmNow && !e.ring) {
      tx = e.home.x + Math.cos(e.t * 0.3) * 4;
      tz = e.home.z + Math.sin(e.t * 0.3) * 4;
      want = false;
    } // indoors, they lose the scent
    let dx = tx - e.x,
      dz = tz - e.z;
    const d = Math.hypot(dx, dz) || 1;
    let sp = e.T.speed * (e.stag > 0 ? 0 : 1) * (want ? 1 : 0.5);
    dx /= d;
    dz /= d;
    // shy of light: lit lamps and wayfires push them away
    for (const l of LAMPS)
      if (l.lit) {
        const lx = e.x - l.x,
          lz = e.z - l.z,
          ld = Math.hypot(lx, lz);
        if (ld < 6 && ld > 1e-3) {
          dx += (lx / ld) * 1.5;
          dz += (lz / ld) * 1.5;
        }
      }
    // keep apart from each other
    for (const o of COMBAT.enemies)
      if (o !== e && o.alive && !o.boss) {
        const ox = e.x - o.x,
          oz = e.z - o.z,
          od = Math.hypot(ox, oz);
        if (od < 1.1 && od > 1e-3) {
          dx += (ox / od) * 0.8;
          dz += (oz / od) * 0.8;
        }
      }
    if (want && d < e.T.reach * 0.8) sp = 0;
    const dl = Math.hypot(dx, dz) || 1;
    e.vx = dampf(e.vx, (dx / dl) * sp, e.stag > 0 ? 2 : 5, dt);
    e.vz = dampf(e.vz, (dz / dl) * sp, e.stag > 0 ? 2 : 5, dt);
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    if (!inWorld(e.x, e.z)) {
      e.x -= e.vx * dt;
      e.z -= e.vz * dt;
    }
    if (!e.ring)
      for (const c of safeCircles()) {
        if (c.village && typeof e.zone !== "string" && e.zone?.inside) continue;
        const ox = e.x - c.x,
          oz = e.z - c.z,
          od = Math.hypot(ox, oz);
        if (od < c.r && od > 1e-3) {
          e.x = c.x + (ox / od) * c.r;
          e.z = c.z + (oz / od) * c.r;
        }
      }
    const gy0 = groundAt(e.x, e.z, e.y + 2).h;
    e.y = dampf(
      e.y,
      Math.max(gy0, WATER_Y) +
        (e.type === "shade" ? 0.05 : 0.55) +
        Math.sin(e.t * 2.4) * 0.12,
      6,
      dt,
    );
    e.stag = Math.max(0, e.stag - dt);
    e.hitT = Math.max(0, e.hitT - dt);
    // attack
    e.atkT -= dt;
    if (want && !wisp && pd < e.T.reach && e.atkT <= 0 && e.stag <= 0) {
      e.atkT = e.T.rate;
      hurtPlayer(e.T.dmg, e);
      e.lunge = 0.3;
    }
    e.lunge = Math.max(0, (e.lunge || 0) - dt);
    // pose
    e.ry = dampA(e.ry, Math.atan2(player.x - e.x, player.z - e.z), 6, dt);
    e.g.position.set(
      e.x + Math.sin(e.ry) * e.lunge * 1.2,
      e.y,
      e.z + Math.cos(e.ry) * e.lunge * 1.2,
    );
    e.g.rotation.y = e.ry;
    e.g.scale.setScalar(e.fade * (1 + Math.sin(e.t * 5) * 0.03));
    e.mat.uniforms.uT.value = e.t;
    e.mat.uniforms.uHit.value = e.hitT * 3;
    e.g.visible = e.ug ? UG.ugShown : !UG.surfHidden;
    if (R() < dt * 9)
      PS.n.spawn(
        e.x + rnd(-0.2, 0.2),
        e.y + (e.type === "shade" ? rnd(0.3, 1.6) : rnd(-0.1, 0.3)),
        e.z + rnd(-0.2, 0.2),
        -e.vx * 0.3,
        rnd(0.1, 0.4),
        -e.vz * 0.3,
        rnd(0.6, 1.1),
        0.18,
        0.5,
        _pc.set(pick([0x140c1c, 0x24183a])),
        0.55,
        0,
        { drag: 1 },
      );
  }
  // the player's warmth comes back away from danger, and quickly by a fire
  COMBAT.regenT += dt;
  const fireNear = KFIRES.some(
    (f) => f.lit && Math.hypot(f.x - player.x, f.z - player.z) < 4,
  );
  if (
    !COMBAT.down &&
    player.warmth < (player.warmthMax ?? 10) &&
    (COMBAT.regenT > 4 || fireNear)
  )
    player.warmth = Math.min(
      player.warmthMax ?? 10,
      player.warmth + dt * (fireNear ? 1.5 : 0.3),
    );
  COMBAT.hurtFx = Math.max(0, COMBAT.hurtFx - dt * 0.8);
  updateCompanionFight(dt, t);
  updateDecals(dt);
}
