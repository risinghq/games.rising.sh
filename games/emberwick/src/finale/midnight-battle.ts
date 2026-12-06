// The timed battle before midnight. finaleUpdate runs every frame while FINALE.battle is set:
// it advances the clock toward midnight, frees ringed gloamlings to attack, refills the ring
// and slams the ground under the player. The fight gets faster in its last stretch.
import { TAU, clamp, lerp, rnd } from "../core/shared.js";
import { player } from "../chars/population/placement.js";
import { TIME } from "../systems/lighting/time-keys.js";
import { SCENE } from "../dialog/scene.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { spawnEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { shadowSlam } from "../combat/shadow-slam.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryEnemy } from "../world/shared-types-helpers.js";
import { FIELD } from "../world/npc-state.js";
import { FINALE } from "./midnight-field/state.js";

export const MIDNIGHT_BATTLE_SECONDS = 46;
export const FIRST_REINFORCEMENT_DELAY = 1.5;
export const FIRST_SLAM_DELAY = 4;

const CLOCK_START_HOUR = 23.8;
const CLOCK_END_HOUR = 23.995;

// Past this many seconds the fight is in its last stretch.
const BATTLE_LATE_SECONDS = 30;
const BATTLE_SURGE_SECONDS = 24;
const REINFORCEMENT_INTERVAL = { early: 4.6, late: 3.2 };
const SLAM_INTERVAL = { early: 5.2, late: 3.6 };

const RING_REFILL_BELOW = 6;
const RING_REFILL_COUNT = 3;
const RING_SPAWN_DISTANCE = 17;

const SLAM_SCATTER = 0.5;
const SLAM_RADIUS = 2.2;
const SLAM_DURATION = 1.25;
const SLAM_DAMAGE = 2;

// Fires of these kinds stay lit when midnight snuffs the rest.
export const NEVER_SNUFFED_FIRES = ["ghost", "wisp", "gloam"];

export function finaleUpdate(dt: number): void {
  const battle = FINALE.battle;
  if (!battle) return;

  battle.t += dt;
  TIME.h = lerp(
    CLOCK_START_HOUR,
    CLOCK_END_HOUR,
    clamp(battle.t / battle.dur, 0, 1),
  );
  battle.next -= dt;
  battle.slam -= dt;

  const isLate = battle.t > BATTLE_LATE_SECONDS;
  if (battle.next <= 0) {
    battle.next = isLate
      ? REINFORCEMENT_INTERVAL.late
      : REINFORCEMENT_INTERVAL.early;
    const ringedBeforeRelease = releaseRingedEnemies(
      battle.t > BATTLE_SURGE_SECONDS ? 3 : 2,
    );
    if (ringedBeforeRelease < RING_REFILL_BELOW) refillRing();
  }
  if (battle.slam <= 0 && !COMBAT.down) {
    battle.slam = isLate ? SLAM_INTERVAL.late : SLAM_INTERVAL.early;
    shadowSlam(
      player.x + rnd(-SLAM_SCATTER, SLAM_SCATTER),
      player.z + rnd(-SLAM_SCATTER, SLAM_SCATTER),
      SLAM_RADIUS,
      SLAM_DURATION,
      SLAM_DAMAGE,
    );
    AUDIO.roar?.();
  }
  if (battle.t >= battle.dur && !COMBAT.down && !SCENE.active) {
    FINALE.battle = null;
    battle.res();
  }
}

function isRinged(enemy: StoryEnemy): boolean {
  return Boolean(enemy.alive && enemy.ring);
}

// The ringed gloamlings closest to the player break formation and attack.
// Returns how many were ringed before the release.
function releaseRingedEnemies(count: number): number {
  const distanceToPlayer = (enemy: StoryEnemy) =>
    Math.hypot(enemy.x - player.x, enemy.z - player.z);
  const ringed = FINALE.ring
    .filter(isRinged)
    .sort((a, b) => distanceToPlayer(a) - distanceToPlayer(b));
  for (const enemy of ringed.slice(0, count)) enemy.ring = null;
  return ringed.length;
}

// New gloamlings fade in at random points on a circle round the field.
function refillRing(): void {
  const field = FIELD();
  for (let i = 0; i < RING_REFILL_COUNT; i++) {
    const angle = rnd(0, TAU);
    const enemy: StoryEnemy = spawnEnemy(
      "gloamling",
      field.x + Math.cos(angle) * RING_SPAWN_DISTANCE,
      field.z + Math.sin(angle) * RING_SPAWN_DISTANCE,
      { zone: "ring" },
    );
    enemy.fade = 0;
  }
}
