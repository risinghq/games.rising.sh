// ---- frame: warmth, boss bar, idle chatter, map redraw --------------------------------------------------------------------------
import { R, clamp, pick } from "../../core/shared.js";
import { PARTY, player } from "../../chars/population/placement.js";
import { CAM } from "../../systems/camera.js";
import { $ } from "../shared.js";
import { idleLines } from "../support.js";
import { UI } from "../compose.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../dialog/scene.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";

const FRAME_COLD_BELOW = 0.4,
  FRAME_DEFAULT_WARMTH = 10,
  FRAME_FROST_HURT_WEIGHT = 0.9,
  FRAME_FROST_COLD_WEIGHT = 0.55,
  FRAME_BOSS_BAR_RANGE = 45,
  FRAME_IDLE_STILL_SPEED = 0.2,
  FRAME_IDLE_CHATTER_AFTER = 16,
  FRAME_IDLE_COOLDOWN = -22,
  FRAME_IDLE_BUBBLE_SECONDS = 3.8,
  FRAME_MAP_REDRAW_SECONDS = 1 / 20;

function framePlayerWarmthFraction(): number {
  return (
    (player.warmth ?? FRAME_DEFAULT_WARMTH) /
    (player.warmthMax ?? FRAME_DEFAULT_WARMTH)
  );
}

export function frameUpdateWarmth() {
  const warmth = framePlayerWarmthFraction();
  if (UI.warmEl) {
    (UI.warmEl.firstElementChild as HTMLElement).style.width =
      (warmth * 100).toFixed(1) + "%";
    UI.warmEl.classList.toggle("cold", warmth < FRAME_COLD_BELOW);
  }
  const frost =
    COMBAT.hurtFx * FRAME_FROST_HURT_WEIGHT +
    (1 - warmth) * FRAME_FROST_COLD_WEIGHT;
  $("frost").style.opacity = clamp(frost, 0, 1).toFixed(2);
}

export function frameUpdateBossBar() {
  const boss = COMBAT.boss;
  if (
    boss &&
    boss.alive &&
    Math.hypot(boss.x - player.x, boss.z - player.z) < FRAME_BOSS_BAR_RANGE
  ) {
    UI.boss(true, boss.hp / boss.hpMax);
  } else if (!$("bossbar").hidden) UI.boss(false);
}

// Standing still long enough makes a party member speak; moving resets the count.
export function frameUpdateIdleChatter(dt: number) {
  const standingStill =
    player.speed < FRAME_IDLE_STILL_SPEED &&
    !DLG.active &&
    !SCENE.active &&
    !CAM.intro;
  UI.idle = (UI.idle || 0) + (standingStill ? dt : -UI.idle);
  if (UI.idle <= FRAME_IDLE_CHATTER_AFTER) return;
  UI.idle = FRAME_IDLE_COOLDOWN;
  const speaker = PARTY[1 + Math.floor(R() * 2)];
  if (!speaker) return;
  const lines = idleLines(speaker);
  if (lines.length) UI.bubble(speaker, pick(lines), FRAME_IDLE_BUBBLE_SECONDS);
}

export function frameUpdateMap(dt: number) {
  UI.mapT = (UI.mapT || 0) - dt;
  if (UI.mapT > 0 || (window as { __hold?: boolean }).__hold) return;
  UI.mapT = FRAME_MAP_REDRAW_SECONDS;
  UI.drawMap();
}
