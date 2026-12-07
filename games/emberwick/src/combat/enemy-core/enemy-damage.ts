// ---- damage: hits on enemies and what happens when one runs out of health ------------------------------------------------
import { COMBAT } from "../../registry/combat.js";
import type { RulesEnemy } from "./types.js";
import { killEnemy } from "./enemy-lifecycle.js";
import { bossDefeated } from "../boss-fight.js";

const ENEMY_STAGGER_SECONDS = 0.6;
const ENEMY_AREA_HIT_FLASH = 0.25;
const ENEMY_HIT_FLASH = 0.2;
const BOSS_SHRUG_SECONDS = 0.6;
const BOSS_SHRUG_RANGE = 2.5;
const BOSS_AREA_HIT_REACH = 2.6;

function finishIfDead(e: RulesEnemy): void {
  if (e.hp > 0) return;
  if (e.boss) bossDefeated(e);
  else killEnemy(e);
}

export function hurtEnemiesAround(
  x: number,
  z: number,
  r: number,
  dmg: number,
  kb: number,
): number {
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
