import * as THREE from "three";
import { TAU, dampA, dampf, pick, rnd } from "../core/shared.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { SITES } from "../regions/region-types-paths.js";
import type { RegionKFire } from "../core/kfires.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { UI } from "../ui/compose.js";
import { HOOK } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import { setFireLit } from "../magic/fire/index.js";
import type { RulesEnemy } from "./enemy-core/types.js";
import { COMBAT } from "./enemy-core/state-stats.js";
import { gloamMaterial } from "./enemy-core/gloam-material.js";
import { BOSS_EYE_MAT, EYE_MAT } from "./enemy-core/gloam-mesh.js";
import { killEnemy, spawnEnemy } from "./enemy-core/enemy-lifecycle.js";
import { shadowSlam } from "./shadow-slam.js";
import { AUDIO } from "../audio/audio.js";

// ---- the Hollow: a knot of gloam as big as a barn, wrapped round the wizard ---------------------------------------------------
export function spawnBoss(): RulesEnemy {
  const H = SITES.hollow;
  const e = spawnEnemy("shade", H.x + 1.5, H.z - 4.5, { hp: 12 });
  e.boss = true;
  e.bossScale = 2.6;
  e.vulnerable = false;
  e.phase = 0;
  e.slamT = 3;
  e.spawnT = 4;
  e.vulnT = 0;
  e.homeX = e.x;
  e.homeZ = e.z;
  e.g.scale.setScalar(e.bossScale);
  e.mat.uniforms.uRim.value.set(0x9a6af8);
  e.g.children.forEach((c) => {
    if (c instanceof THREE.Mesh && c.material === EYE_MAT)
      c.material = BOSS_EYE_MAT;
  });
  // The Hollow wears three stacked hats.
  const hatMat = new THREE.MeshBasicMaterial({ color: 0x0c0814 });
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(
      new THREE.ConeGeometry(0.26 - i * 0.03, 0.5, 8),
      hatMat,
    );
    h.position.set(0, 2.25 + i * 0.32, 0);
    h.rotation.z = (i - 1) * 0.18;
    e.g.add(h);
    const br = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38 - i * 0.05, 0.38 - i * 0.05, 0.03, 12),
      hatMat,
    );
    br.position.set(0, 2.02 + i * 0.32, 0);
    e.g.add(br);
  }
  e.shroud = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.6, 2),
    gloamMaterial(0x05030a, 0x4a2a8a),
  );
  e.shroud.position.set(0, 1.1, 0);
  e.shroud.material.uniforms.uFade.value = 0.85;
  e.g.add(e.shroud);
  COMBAT.boss = e;
  for (const f of SITES.hollow.braziers) setFireLit(f, false, true);
  return e;
}
function bossBraziersLit(): number {
  return SITES.hollow.braziers.filter((f: RegionKFire) => f.lit).length;
}
export function updateBoss(e: RulesEnemy, dt: number, t: number): void {
  const shroud = e.shroud!;
  e.mat.uniforms.uT.value = t;
  e.mat.uniforms.uHit.value = e.hitT * 3;
  e.hitT = Math.max(0, e.hitT - dt);
  shroud.material.uniforms.uT.value = t * 1.3;
  const lit = bossBraziersLit();
  if (!e.vulnerable) {
    shroud.scale.setScalar(1 + (4 - lit) * 0.12 + Math.sin(t * 3) * 0.05);
    shroud.material.uniforms.uFade.value = 0.25 + (4 - lit) * 0.18;
    if (lit >= 4) {
      e.vulnerable = true;
      e.vulnT = 11;
      UI.toast(
        "The shroud burns away",
        "Now — flare it while the braziers burn!",
        "combat",
        2.4,
      );
      AUDIO.roar?.();
    }
  } else {
    e.vulnT = (e.vulnT ?? 0) - dt;
    shroud.material.uniforms.uFade.value = 0;
    if (e.vulnT <= 0) {
      e.vulnerable = false;
      for (const f of SITES.hollow.braziers) setFireLit(f, false, true);
      UI.toast(
        "The Hollow breathes out",
        "The braziers gutter and die. Light them again.",
        "combat",
        2.4,
      );
      for (let k = 0; k < 60; k++) {
        const a = rnd(0, TAU);
        PS.n.spawn(
          e.x,
          e.y + 1.5,
          e.z,
          Math.cos(a) * rnd(4, 9),
          rnd(0, 1),
          Math.sin(a) * rnd(4, 9),
          rnd(0.8, 1.4),
          0.4,
          1.2,
          _pc.set(0x0c0814),
          0.7,
          0,
          { drag: 1.5 },
        );
      }
      AUDIO.roar?.();
    }
  }
  e.bossShrugT = Math.max(0, (e.bossShrugT ?? 0) - dt);
  // sway in place, reach out with slams, spit out gloamlings
  e.x = (e.homeX ?? e.x) + Math.sin(t * 0.5) * 1.2;
  e.z = (e.homeZ ?? e.z) + Math.cos(t * 0.37) * 0.8;
  e.y = dampf(e.y, terrainH(e.x, e.z) + 0.1, 3, dt);
  e.ry = dampA(e.ry, Math.atan2(player.x - e.x, player.z - e.z), 2, dt);
  e.g.position.set(e.x, e.y, e.z);
  e.g.rotation.y = e.ry;
  e.g.scale.setScalar(
    (e.bossScale ?? 1) *
      (1 + Math.sin(t * 1.6) * 0.03) *
      ((e.bossShrugT ?? 0) > 0 ? 1.05 : 1),
  );
  if (SCENE.active || DLG.active || COMBAT.down) return;
  e.slamT = (e.slamT ?? 0) - dt;
  e.spawnT = (e.spawnT ?? 0) - dt;
  const pd = Math.hypot(player.x - e.x, player.z - e.z);
  if (e.slamT <= 0 && pd < 22) {
    e.slamT = e.vulnerable ? 3.2 : 2.4;
    shadowSlam(
      player.x + rnd(-0.6, 0.6),
      player.z + rnd(-0.6, 0.6),
      2.3,
      1.15,
      2,
    );
    if (e.hp < 6)
      shadowSlam(player.x + rnd(-4, 4), player.z + rnd(-4, 4), 2.0, 1.4, 2);
  }
  if (e.spawnT <= 0) {
    e.spawnT = 7;
    const n = COMBAT.enemies.filter((o) => o.alive && !o.boss).length;
    if (n < 4)
      for (let k = 0; k < 2; k++) {
        const a = rnd(0, TAU);
        const g = spawnEnemy(
          "gloamling",
          e.x + Math.cos(a) * 3,
          e.z + Math.sin(a) * 3,
          { zone: "boss" },
        );
        g.fade = 0.3;
      }
  }
}
export function resetBoss(): void {
  const e = COMBAT.boss;
  if (!e) return;
  e.hp = e.hpMax;
  e.vulnerable = false;
  for (const f of SITES.hollow.braziers) setFireLit(f, false, true);
}
export function bossDefeated(e: RulesEnemy): void {
  e.alive = false;
  e.dieT = 0;
  COMBAT.boss = null;
  for (const o of COMBAT.enemies) if (o.alive) killEnemy(o);
  AUDIO.bossDie?.();
  for (let i = 0; i < 160; i++)
    PS.n.spawn(
      e.x + rnd(-1.5, 1.5),
      e.y + rnd(0.5, 5),
      e.z + rnd(-1.5, 1.5),
      rnd(-2, 2),
      rnd(1, 4),
      rnd(-4, -0.5),
      rnd(2, 4),
      0.4,
      1.4,
      _pc.set(pick([0x1a1024, 0x2a1a3a, 0x120a1a])),
      0.75,
      0,
      { drag: 0.4 },
    );
  for (const h of HOOK.fire) h("boss", e);
}
