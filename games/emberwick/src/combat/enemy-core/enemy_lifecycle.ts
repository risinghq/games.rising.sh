import { TAU, pick, rnd } from '../../core/shared.js';
import { groundAt } from '../../core/terrain/ground.js';
import { PS, _pc } from '../../systems/particles.js';
import { G } from '../../state.js';
import { RulesEnemy, RulesEnemyOptions } from './types.js';
import { COMBAT, ENEMY } from './state_stats.js';
import { makeGloamMesh } from './gloam_mesh.js';
import { bossDefeated } from '../boss-fight.js';
import { AUDIO } from '../../audio/audio.js';

const ENEMY_SPAWN_ATTACK_DELAY = [0.3, 1] as const;
const ENEMY_SPAWN_CLOCK_RANGE = 10;

const ENEMY_SMOKE_COUNT = 34;
const ENEMY_SMOKE_COLORS = [0x1a1024, 0x2a1a3a, 0x120a1a];
const ENEMY_SHADE_SMOKE_RISE = 1.6;
const ENEMY_SPARK_COUNT = 16;
const ENEMY_SPARK_COLORS = [0xb08aff, 0x7a52d8, 0xe0d0ff];

const ENEMY_FLAME_BONUS_SHADE = 1;
const ENEMY_FLAME_BONUS_GLOAMLING = 0.5;

const ENEMY_STAGGER_SECONDS = 0.6;
const ENEMY_AREA_HIT_FLASH = 0.25;
const ENEMY_HIT_FLASH = 0.2;
const BOSS_SHRUG_SECONDS = 0.6;
const BOSS_SHRUG_RANGE = 2.5;
const BOSS_AREA_HIT_REACH = 2.6;

export function spawnEnemy(type: string, x: number, z: number, o: RulesEnemyOptions = {}): RulesEnemy {
  const T = ENEMY[type]!;
  const m = makeGloamMesh(type);
  const y = groundAt(x, z, 60).h;
  const hp = o.hp ?? T.hp;
  const e: RulesEnemy = {
    type,
    T,
    x,
    z,
    y,
    vx: 0,
    vz: 0,
    hp,
    hpMax: hp,
    atkT: rnd(...ENEMY_SPAWN_ATTACK_DELAY),
    stag: 0,
    hitT: 0,
    t: rnd(0, ENEMY_SPAWN_CLOCK_RANGE),
    home: { x, z },
    zone: o.zone,
    g: m.g,
    mat: m.mat,
    alive: true,
    fade: 0,
    ug: !!o.ug,
    ry: rnd(0, TAU),
    lure: null,
    ring: null,
  };
  COMBAT.enemies.push(e);
  return e;
}

// The shadow unravels and drifts north-east, home toward the Hollow.
function spawnDeathSmoke(e: RulesEnemy): void {
  const rise = e.type === "shade" ? ENEMY_SHADE_SMOKE_RISE : 1;
  for (let i = 0; i < ENEMY_SMOKE_COUNT; i++) {
    PS.n.spawn(
      e.x + rnd(-0.4, 0.4),
      e.y + rnd(0.3, 1.2) * rise,
      e.z + rnd(-0.4, 0.4),
      rnd(0.2, 1.2),
      rnd(0.6, 1.6),
      rnd(-1.8, -0.4),
      rnd(1.4, 2.6),
      0.25,
      0.6,
      _pc.set(pick(ENEMY_SMOKE_COLORS)),
      0.75,
      0,
      { drag: 0.6, ly: e.ug ? 1 : 0 },
    );
  }
}

function spawnDeathSparks(e: RulesEnemy): void {
  for (let i = 0; i < ENEMY_SPARK_COUNT; i++) {
    PS.a.spawn(
      e.x,
      e.y + 0.6,
      e.z,
      rnd(-2, 2),
      rnd(0.5, 3),
      rnd(-2, 2),
      rnd(0.4, 0.9),
      0.12,
      0.02,
      _pc.set(pick(ENEMY_SPARK_COLORS)),
      1.3,
      0,
      { shape: 2, drag: 2, ly: e.ug ? 1 : 0 },
    );
  }
}

export function killEnemy(e: RulesEnemy, quiet = false): void {
  e.alive = false;
  e.dieT = 0;
  if (quiet) {
    e.dieT = 1;
    return;
  }
  COMBAT.kills++;
  G.stats.gloam++;
  AUDIO.gloamDie?.();
  spawnDeathSmoke(e);
  spawnDeathSparks(e);
  if (G.flags.lantern) {
    const bonus = e.type === "shade" ? ENEMY_FLAME_BONUS_SHADE : ENEMY_FLAME_BONUS_GLOAMLING;
    G.flame = Math.min(G.flameMax, G.flame + bonus);
  }
}

function finishIfDead(e: RulesEnemy): void {
  if (e.hp > 0) return;
  if (e.boss) bossDefeated(e);
  else killEnemy(e);
}

export function hurtEnemiesAround(x: number, z: number, r: number, dmg: number, kb: number): number {
  let hitCount = 0;
  for (const e of COMBAT.enemies) {
    const untouchable = !e.alive || (e.boss && !e.vulnerable);
    if (untouchable) {
      if (e.boss && Math.hypot(e.x - x, e.z - z) < r + BOSS_SHRUG_RANGE)
        e.bossShrugT = BOSS_SHRUG_SECONDS;
      continue;
    }
    const dx = e.x - x;
    const dz = e.z - z;
    const d = Math.hypot(dx, dz);
    if (d > r + (e.boss ? BOSS_AREA_HIT_REACH : 0)) continue;
    e.hp -= dmg;
    e.hitT = ENEMY_AREA_HIT_FLASH;
    hitCount++;
    if (!e.boss) {
      e.stag = ENEMY_STAGGER_SECONDS;
      e.vx = (dx / (d || 1)) * kb;
      e.vz = (dz / (d || 1)) * kb;
    }
    finishIfDead(e);
  }
  return hitCount;
}

export function hurtEnemy(e: RulesEnemy, dmg: number): void {
  if (!e.alive || (e.boss && !e.vulnerable)) return;
  e.hp -= dmg;
  e.hitT = ENEMY_HIT_FLASH;
  finishIfDead(e);
}
