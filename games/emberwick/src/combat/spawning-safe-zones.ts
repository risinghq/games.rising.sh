import { R, TAU, pick, rnd } from "../core/shared.js";
import { WATER_Y } from "../core/physics.js";
import { inWorld, terrainH } from "../core/terrain/height-cache.js";
import { LAMPS } from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { CUT } from "../systems/cutaway.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import type { RulesSafeCircle } from "./enemy-core/types.js";
import { COMBAT } from "./enemy-core/state-stats.js";
import { spawnEnemy } from "./enemy-core/enemy-lifecycle.js";

// ---- spawning ---------------------------------------------------------------------------------------------------------
// zones: { x, z, r, max, types, when() } — supplied by the story
export function updateSpawns(dt: number): void {
  if (COMBAT.calm || SCENE.active || DLG.active || UG.zone || CUT.b) return; // nothing comes for you underground or indoors
  COMBAT.spawnT -= dt;
  if (COMBAT.spawnT > 0) return;
  COMBAT.spawnT = rnd(2.5, 5);
  const alive = COMBAT.enemies.filter((e) => e.alive && !e.boss).length;
  if (alive >= 7) return;
  for (const zn of COMBAT.zones) {
    if (zn.when && !zn.when()) continue;
    const dz = Math.hypot(zn.x - player.x, zn.z - player.z);
    if (dz > zn.r + 34) continue;
    const here = COMBAT.enemies.filter((e) => e.alive && e.zone === zn).length;
    if (here >= zn.max) continue;
    for (let tries = 0; tries < 12; tries++) {
      const a = rnd(0, TAU),
        r = Math.sqrt(R()) * zn.r,
        x = zn.x + Math.cos(a) * r,
        z = zn.z + Math.sin(a) * r;
      const pd = Math.hypot(x - player.x, z - player.z);
      if (
        pd < 13 ||
        pd > 34 ||
        !inWorld(x, z) ||
        (terrainH(x, z) < WATER_Y - 0.6 && !zn.water)
      )
        continue;
      if (safeFromGloam(x, z)) continue;
      const type = pick(zn.types || ["gloamling"]);
      const e = spawnEnemy(type, x, z, { zone: zn });
      for (let i = 0; i < 20; i++)
        PS.n.spawn(
          x + rnd(-0.6, 0.6),
          e.y + rnd(0, 1),
          z + rnd(-0.6, 0.6),
          0,
          rnd(0.2, 0.6),
          0,
          rnd(0.8, 1.5),
          0.3,
          0.8,
          _pc.set(0x140c1c),
          0.6,
          0,
          {},
        );
      break;
    }
    break;
  }
}
// places the gloam won't go: the lamplit village, Hesk's warded isle, lit wayfires, beacons and wisp-lamps
export const SAFE: { list: RulesSafeCircle[]; t: number } = { list: [], t: 0 };
export function safeCircles(): RulesSafeCircle[] {
  if (SAFE.t > 0) return SAFE.list;
  SAFE.t = 0.5;
  const L = SAFE.list;
  L.length = 0;
  if (!COMBAT.villageOpen) L.push({ x: 0, z: 0, r: 50, village: true });
  L.push({ x: -118, z: 90.4, r: 9 });
  for (const f of KFIRES)
    if (f.lit && (f.wayfire || f.beacon)) L.push({ x: f.x, z: f.z, r: 6 });
  for (const l of LAMPS) if (l.lit) L.push({ x: l.x, z: l.z, r: 4.5 });
  return L;
}
function safeFromGloam(x: number, z: number): boolean {
  for (const c of safeCircles())
    if (Math.hypot(x - c.x, z - c.z) < c.r + 2) return true;
  return false;
}
