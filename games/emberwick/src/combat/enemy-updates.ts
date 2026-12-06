import { R, V3, dampA, dampf, pick, rnd } from "../core/shared.js";
import { WATER_Y } from "../core/physics.js";
import { inWorld } from "../core/terrain/height-cache.js";
import { groundAt } from "../core/terrain/ground.js";
import { scene } from "../world/scene.js";
import { LAMPS } from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { CUT } from "../systems/cutaway.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { COMBAT } from "./enemy-core/state-stats.js";
import { killEnemy } from "./enemy-core/enemy-lifecycle.js";
import { hurtPlayer } from "./player-damage.js";
import { SAFE, safeCircles, updateSpawns } from "./spawning-safe-zones.js";
import { updateCompanionFight, updateDecals } from "./companion-combat.js";
import { updateBoss } from "./boss-fight.js";

// ---- per frame -----------------------------------------------------------------------------------------------------------
const _ep = new V3();
type Enemy = (typeof COMBAT.enemies)[number];
type Wisp = (typeof MAGIC.wisps)[number];

/** A dead enemy shrinks and fades, then leaves the scene. Returns true when it is gone. */
function fadeDead(e: Enemy, dt: number): boolean {
  const dieT = (e.dieT = (e.dieT ?? 0) + dt * 2.5);
  e.g.scale.setScalar(
    Math.max(0.01, 1 - dieT) * (e.boss ? (e.bossScale ?? 1) : 1),
  );
  e.mat.uniforms.uFade.value = Math.max(0, 1 - dieT);
  if (dieT < 1) return false;
  scene.remove(e.g);
  e.mat.dispose();
  return true;
}

/** A sent-home enemy drifts away as a fading wisp of light. */
function driftHome(e: Enemy, dt: number): void {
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
}

interface Goal {
  tx: number;
  tz: number;
  /** Chasing the player's lantern, not circling or wandering. */
  want: boolean;
}

/** What it wants: your lantern, unless a wisp dances nearby, it circles a ring, or you are calm or out of reach. */
function chooseGoal(
  e: Enemy,
  pd: number,
  wisp: Wisp | undefined,
  calmNow: boolean,
  dt: number,
): Goal {
  if (e.ring) {
    const r = e.ring;
    r.a += r.sp * dt;
    return {
      tx: r.cx + Math.cos(r.a) * r.r,
      tz: r.cz + Math.sin(r.a) * r.r,
      want: false,
    };
  }
  if (calmNow) {
    const a = e.t * 0.4 + e.home.x;
    return {
      tx: player.x + Math.cos(a) * 7,
      tz: player.z + Math.sin(a) * 7,
      want: false,
    };
  }
  // indoors, they lose the scent
  if ((pd > 26 || CUT.b) && !wisp)
    return {
      tx: e.home.x + Math.cos(e.t * 0.3) * 4,
      tz: e.home.z + Math.sin(e.t * 0.3) * 4,
      want: false,
    };
  return wisp
    ? { tx: wisp.x, tz: wisp.z, want: true }
    : { tx: player.x, tz: player.z, want: true };
}

/** Push (dx, dz) away from a point closer than `within`, by `weight`. */
function repel(
  e: Enemy,
  v: { dx: number; dz: number },
  px: number,
  pz: number,
  within: number,
  weight: number,
): void {
  const ox = e.x - px,
    oz = e.z - pz,
    od = Math.hypot(ox, oz);
  if (od < within && od > 1e-3) {
    v.dx += (ox / od) * weight;
    v.dz += (oz / od) * weight;
  }
}

/** Move toward the goal, shy of lit lamps and apart from each other. */
function steer(e: Enemy, goal: Goal, dt: number): void {
  const v = { dx: goal.tx - e.x, dz: goal.tz - e.z };
  const d = Math.hypot(v.dx, v.dz) || 1;
  let sp = e.T.speed * (e.stag > 0 ? 0 : 1) * (goal.want ? 1 : 0.5);
  v.dx /= d;
  v.dz /= d;
  for (const l of LAMPS) if (l.lit) repel(e, v, l.x, l.z, 6, 1.5);
  for (const o of COMBAT.enemies)
    if (o !== e && o.alive && !o.boss) repel(e, v, o.x, o.z, 1.1, 0.8);
  if (goal.want && d < e.T.reach * 0.8) sp = 0;
  const dl = Math.hypot(v.dx, v.dz) || 1;
  const rate = e.stag > 0 ? 2 : 5;
  e.vx = dampf(e.vx, (v.dx / dl) * sp, rate, dt);
  e.vz = dampf(e.vz, (v.dz / dl) * sp, rate, dt);
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  if (!inWorld(e.x, e.z)) {
    e.x -= e.vx * dt;
    e.z -= e.vz * dt;
  }
}

/** Safe circles (the village, lit camps) shove enemies out; ring dancers ignore them. */
function keepOutOfSafeCircles(e: Enemy): void {
  if (e.ring) return;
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
}

function hover(e: Enemy, dt: number): void {
  const gy0 = groundAt(e.x, e.z, e.y + 2).h;
  e.y = dampf(
    e.y,
    Math.max(gy0, WATER_Y) +
      (e.type === "shade" ? 0.05 : 0.55) +
      Math.sin(e.t * 2.4) * 0.12,
    6,
    dt,
  );
}

function attack(e: Enemy, pd: number, strikes: boolean, dt: number): void {
  e.atkT -= dt;
  if (strikes && pd < e.T.reach && e.atkT <= 0 && e.stag <= 0) {
    e.atkT = e.T.rate;
    hurtPlayer(e.T.dmg, e);
    e.lunge = 0.3;
  }
  e.lunge = Math.max(0, (e.lunge || 0) - dt);
}

function pose(e: Enemy, dt: number): void {
  e.ry = dampA(e.ry, Math.atan2(player.x - e.x, player.z - e.z), 6, dt);
  const lunge = e.lunge ?? 0;
  e.g.position.set(
    e.x + Math.sin(e.ry) * lunge * 1.2,
    e.y,
    e.z + Math.cos(e.ry) * lunge * 1.2,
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

/** One living, non-boss enemy's frame. */
function updateGrunt(e: Enemy, dt: number, calmNow: boolean): void {
  const pd = Math.hypot(player.x - e.x, player.z - e.z);
  // gone below ground: they lose you
  if ((pd > 80 || (UG.zone && !e.ug)) && !e.ring) {
    killEnemy(e, true);
    return;
  }
  e.fade = Math.min(1, e.fade + dt * 1.5);
  if (e.homeward) {
    driftHome(e, dt);
    return;
  }
  const wisp = MAGIC.wisps.find((w) => Math.hypot(w.x - e.x, w.z - e.z) < 12);
  const goal = chooseGoal(e, pd, wisp, calmNow, dt);
  steer(e, goal, dt);
  keepOutOfSafeCircles(e);
  hover(e, dt);
  e.stag = Math.max(0, e.stag - dt);
  e.hitT = Math.max(0, e.hitT - dt);
  attack(e, pd, goal.want && !wisp, dt);
  pose(e, dt);
}

/** The player's warmth comes back away from danger, and quickly by a fire. */
function regenWarmth(dt: number): void {
  COMBAT.regenT += dt;
  const fireNear = KFIRES.some(
    (f) => f.lit && Math.hypot(f.x - player.x, f.z - player.z) < 4,
  );
  const max = player.warmthMax ?? 10;
  if (COMBAT.down || player.warmth >= max) return;
  if (COMBAT.regenT > 4 || fireNear)
    player.warmth = Math.min(max, player.warmth + dt * (fireNear ? 1.5 : 0.3));
}

export function updateEnemies(dt: number, t: number): void {
  SAFE.t -= dt;
  updateSpawns(dt);
  const calmNow = COMBAT.calm;
  for (let i = COMBAT.enemies.length - 1; i >= 0; i--) {
    const e = COMBAT.enemies[i];
    e.t += dt;
    if (!e.alive) {
      if (fadeDead(e, dt)) COMBAT.enemies.splice(i, 1);
    } else if (e.boss) updateBoss(e, dt, t);
    else updateGrunt(e, dt, calmNow);
  }
  regenWarmth(dt);
  COMBAT.hurtFx = Math.max(0, COMBAT.hurtFx - dt * 0.8);
  updateCompanionFight(dt, t);
  updateDecals(dt);
}
