import * as THREE from "three";
import { R, lerp, pick, rnd } from "../core/shared.js";
import { WATER_Y } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { addEmitter } from "../core/emitters.js";
import { scene } from "../registry/scene.js";
import { kfire } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { player } from "../registry/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { NIGHT } from "../systems/lighting/light-pool.js";
import { G } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { MAGIC } from "../core/magic-config.js";
import type { StoryFire } from "../story/types-and-helpers.js";
import type { StoryEmitter } from "../world/shared-types-helpers.js";
import { WISPS } from "../world/shared-types-helpers.js";

// ---- the wisps of the fen -------------------------------------------------------------------------------------
const WISP_GEO = new THREE.IcosahedronGeometry(0.12, 1);
export function addWisp(x: number, z: number): void {
  const y = Math.max(terrainH(x, z), WATER_Y) + 1.1;
  const f: StoryFire = kfire("wisp" + WISPS.length, "wisp", x, y, z, {
    s: 0.5,
    lit: true,
    label: "the wisp",
  });
  const mesh = new THREE.Mesh(
    WISP_GEO,
    new THREE.MeshBasicMaterial({ color: 0xc8ffd8 }),
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const e: StoryEmitter = addEmitter(x, y, z, {
    color: 0x6aff9a,
    int: 3,
    range: 6,
    flick: 0.1,
    glow: 0.7,
    prio: 0,
  });
  e.dynamic = true;
  WISPS.push({
    f,
    home: { x, z },
    mesh,
    e,
    t: rnd(0, 20),
    x,
    z,
    y,
    hold: 0,
    still: 0,
  });
}
export function nearestWispFire(): StoryFire | null {
  let best: StoryFire | null = null,
    bd = 1e9;
  for (const w of WISPS) {
    const d = Math.hypot(w.x - player.x, w.z - player.z);
    if (d < bd) {
      bd = d;
      best = w.f;
    }
  }
  return best;
}
export function updateFenWisps(dt: number, _t: number): void {
  const taught = G.flags.wispTaught,
    still = player.speed < 0.35 && !DLG.active;
  for (const w of WISPS) {
    w.t += dt;
    const d = Math.hypot(w.x - player.x, w.z - player.z);
    if (d > 70) continue;
    let tx = w.home.x + Math.cos(w.t * 0.31) * 2.6 + Math.sin(w.t * 0.13) * 1.4,
      tz = w.home.z + Math.sin(w.t * 0.27) * 2.6,
      sp = 1.0;
    if (MAGIC.drawing && MAGIC.drawing.f === w.f) {
      tx = w.x;
      tz = w.z;
      sp = 0;
    } else if (d < 9 && G.flags.lantern) {
      w.still = still ? w.still + dt : 0;
      if (taught && w.still > 0.6) {
        tx = player.x + ((w.x - player.x) / d) * 1.5;
        tz = player.z + ((w.z - player.z) / d) * 1.5;
        sp = 1.6;
      } // shy, but curious
      else if (!still || !taught) {
        const k = d < 5 ? 1 : 0.4;
        tx = w.x + ((w.x - player.x) / d) * 4 * k;
        tz = w.z + ((w.z - player.z) / d) * 4 * k;
        sp = d < 5 ? 3.4 : 1.4;
      } // bolts away from anyone rushing at it
    }
    const dx = tx - w.x,
      dz = tz - w.z,
      dl = Math.hypot(dx, dz);
    if (dl > 0.02) {
      const st = Math.min(dl, sp * dt);
      w.x += (dx / dl) * st;
      w.z += (dz / dl) * st;
    }
    if (Math.hypot(w.x - w.home.x, w.z - w.home.z) > 14) {
      w.x = lerp(w.x, w.home.x, dt);
      w.z = lerp(w.z, w.home.z, dt);
    }
    w.y =
      Math.max(terrainH(w.x, w.z), WATER_Y) + 1.0 + Math.sin(w.t * 2.1) * 0.25;
    w.f.x = w.x;
    w.f.z = w.z;
    w.f.y = w.y - 0.3;
    w.mesh.position.set(w.x, w.y, w.z);
    w.mesh.visible = !UG.surfHidden;
    w.e.p.set(w.x, w.y, w.z);
    w.e.int = 2 + NIGHT * 3;
    if (R() < dt * 12 && w.mesh.visible)
      PS.a.spawn(
        w.x + rnd(-0.08, 0.08),
        w.y,
        w.z + rnd(-0.08, 0.08),
        rnd(-0.2, 0.2),
        rnd(-0.1, 0.2),
        rnd(-0.2, 0.2),
        rnd(0.4, 0.8),
        0.16,
        0.02,
        _pc.set(pick([0x7affa8, 0xd0ffe0, 0x4ae880])),
        1.2,
        0,
        { shape: 2 },
      );
  }
}
