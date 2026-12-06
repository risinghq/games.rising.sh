// ---- frame: the debug stats panel ------------------------------------------------------------------------------------------------
import type * as THREE from "three";
import { emitters } from "../../core/emitters.js";
import { renderer } from "../../world/scene.js";
import { pool } from "../../world/sky.js";
import { UG } from "../../under/state.js";
import { player } from "../../chars/population/placement.js";
import { PS } from "../../systems/particles.js";
import { CUT } from "../../systems/cutaway.js";
import { $ } from "../shared.js";
import { UI } from "../compose.js";
import { q } from "../../state.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";
import { FPS } from "../../main/renderer.js";

const FRAME_STATS_REFRESH_SECONDS = 0.25,
  FRAME_LIT_LIGHT_INTENSITY = 0.05;

function frameStatsZone(): string {
  if (UG.zone) return `under: ${UG.zone}`;
  return CUT.b ? `${CUT.b.id}/${CUT.f}` : "outdoors";
}

function frameStatsRows(): [string, string | number][] {
  const info = renderer.info.render,
    litLights = pool.filter(
      (l: THREE.PointLight) => l.intensity > FRAME_LIT_LIGHT_INTENSITY,
    ).length,
    liveEnemies = COMBAT.enemies.filter(
      (e: { alive: boolean }) => e.alive,
    ).length;
  return [
    ["frame", `${FPS.ms.toFixed(1)} ms · ${Math.round(1000 / FPS.ms)} fps`],
    ["resolution", `${renderer.getPixelRatio().toFixed(2)}× dpr`],
    ["draw calls", info.calls],
    ["triangles", (info.triangles / 1000).toFixed(0) + "k"],
    ["point lights", `${litLights} / ${pool.length} of ${emitters.length}`],
    ["zone", frameStatsZone()],
    ["main quest", q("main")],
    ["gloam", liveEnemies],
    ["particles", PS.n.n + PS.a.n],
    ["pos", `${player.x.toFixed(1)}, ${player.z.toFixed(1)}`],
  ];
}

export function frameUpdateStats(dt: number) {
  UI.statT = (UI.statT || 0) - dt;
  if (UI.statT > 0) return;
  UI.statT = FRAME_STATS_REFRESH_SECONDS;
  $("stats").innerHTML = frameStatsRows()
    .map(([name, value]) => `<span>${name}</span><span>${value}</span>`)
    .join("");
}
