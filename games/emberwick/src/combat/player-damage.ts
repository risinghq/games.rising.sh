import { IS_TOUCH, PI, lerp, pick } from "../core/shared.js";
import type { RegionKFire } from "../core/kfires.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { PARTY, player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { PV } from "../systems/player.js";
import { teleportParty } from "../systems/companions.js";
import { UI } from "../ui/compose.js";
import { G } from "../state.js";
import { wait } from "../dialog/waits.js";
import { DLG } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { SCENE } from "../dialog/scene.js";
import { fadeIn, fadeOut } from "../dialog/fades.js";
import { COMBAT } from "./enemy-core/state-stats.js";
import { killEnemy } from "./enemy-core/enemy-lifecycle.js";
import { resetBoss } from "./boss-fight.js";
import { AUDIO } from "../audio/audio.js";

// ---- the player's warmth --------------------------------------------------------------------------------------------
export function hurtPlayer(
  dmg: number,
  from: { x: number; y: number; z: number } | null,
): void {
  if (COMBAT.down || SCENE.active || DLG.active || PV.iframes > 0) return;
  player.warmth = Math.max(0, (player.warmth ?? 10) - dmg);
  COMBAT.hurtFx = Math.min(1, COMBAT.hurtFx + 0.5 * dmg);
  COMBAT.regenT = 0;
  player.flinch = 0.25;
  AUDIO.hurt?.();
  // a word of advice, the first time
  if (!G.seen.tipGloam) {
    G.seen.tipGloam = true;
    UI.toast(
      "The gloam",
      IS_TOUCH
        ? "They go for your lantern. Flare (2) drives them back, Mend (1) warms you, and » dashes clear."
        : "They go for your lantern. Flare (2) drives them back, Mend (1) warms you, and Space dashes clear.",
      "combat",
      6,
    );
  } else if (player.warmth <= 4 && !G.seen.tipCold) {
    G.seen.tipCold = true;
    UI.toast(
      "You\u2019re going cold",
      "Cast Mend (1), or get close to a fire. If your warmth runs out, your friends will carry you back to the nearest wayfire.",
      "cold",
      6,
    );
  }
  if (from)
    for (let i = 0; i < 10; i++)
      PS.n.spawn(
        lerp(from.x, player.x, i / 10),
        player.y + 0.9,
        lerp(from.z, player.z, i / 10),
        0,
        0.2,
        0,
        0.5,
        0.18,
        0.05,
        _pc.set(0x1a1024),
        0.7,
        0,
        { ly: UG.zone ? 1 : 0 },
      );
  if (player.warmth <= 0) faint();
}
function faint(): void {
  if (COMBAT.down) return;
  COMBAT.down = true;
  G.stats.faints++;
  cutscene("faint", async () => {
    player.pose = "lie";
    player.yaw0 = player.face;
    UI.toast(
      "The cold takes you",
      "Everything goes grey and quiet…",
      "cold",
      2.5,
    );
    AUDIO.faint?.();
    await wait(1.4);
    await fadeOut(0.8);
    for (const e of COMBAT.enemies)
      if (
        !e.boss &&
        !e.ring &&
        Math.hypot(e.x - player.x, e.z - player.z) < (COMBAT.faintHook ? 9 : 60)
      )
        killEnemy(e, true);
    if (COMBAT.faintHook) COMBAT.faintHook();
    else {
      const wf = nearestWayfire(player.x, player.z) || { x: -7.5, z: 11, y: 0 };
      teleportParty(wf.x + 1.6, wf.z + 1.6, PI * 0.75);
    }
    player.pose = "stand";
    player.warmth = player.warmthMax ?? 10;
    G.flame = Math.max(G.flame, 3);
    COMBAT.down = false;
    await wait(0.3);
    await fadeIn(0.8);
    const line = pick([
      "Easy. We dragged you to the fire. You're heavier than you look.",
      "Up you get. That's twice I've carried someone this week.",
      "Back with us? Good. Don't do that again.",
    ]);
    const companion = PARTY[1];
    if (companion) UI.bubble(companion, line, 4);
    if (COMBAT.boss && COMBAT.boss.alive) resetBoss();
  });
}
function nearestWayfire(x: number, z: number): RegionKFire | null {
  let best: RegionKFire | null = null,
    bd = 1e9;
  for (const f of KFIRES)
    if ((f.wayfire || f.beacon) && f.lit) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
  return best;
}
