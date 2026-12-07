import * as THREE from "three";
import type { CoreVec2 } from "../core/shared.js";
import { PI, R, TAU, clamp, lerp, pick, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { worldMat } from "../core/materials/world-material.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { cyl, torus } from "../core/geometry/primitives.js";
import { WATER_Y, walkPolyW } from "../core/physics.js";
import { addEmitter } from "../core/emitters.js";
import { withLocal } from "../core/geometry/building-state.js";
import { scene } from "../registry/scene.js";
import type {
  RegionLamp,
  RegionStoneSet,
  RegionThorn,
} from "../regions/region-types-paths.js";
import { LAMPS, STONESETS, THORNS } from "../regions/region-types-paths.js";
import { UGM } from "../under/state.js";
import { PS, _pc, burst } from "../systems/particles.js";
import { G, HOOK, saveGame } from "../state.js";
import type { RulesBreakable } from "../core/magic-config.js";
import { BREAKABLES } from "../core/magic-config.js";
import { AUDIO } from "../audio/audio.js";

// ---- the world's magical furniture: wisp-lamps, wisp-stones, brambles, rubble -----------------------------------------
export function initMagicWorld(): void {
  for (const l of LAMPS) {
    l.glow = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.13, 1),
      new THREE.MeshBasicMaterial({ color: 0x9affc0 }),
    );
    l.glow.position.set(l.x, l.y - 0.15, l.z);
    l.glow.visible = false;
    scene.add(l.glow);
    l.e = addEmitter(l.x, l.y, l.z, {
      color: 0x7affa8,
      int: 6,
      range: 11,
      flick: 0.08,
      glow: 0.8,
      prio: 1,
    });
    l.e.on = 0;
    if (G.lamps[l.id]) lightLamp(l, true);
  }
  for (const s of STONESETS) {
    s.meshes = s.pts.map(([x, z]) => {
      const b = new Batch();
      withLocal(() => {
        B.to(b);
        B.occ = 0;
        cyl(0, -0.5, 0, 0.62, 0.72, 0.5, 9, 0x8a9a8a, PAT.ROCK);
        torus(0, 0.0, 0, 0.5, 0.03, 3, 18, 0x7affb0, 0, {
          rx: PI / 2,
          em: 1.6,
        });
      });
      const m = new THREE.Mesh(b.toGeometry(), worldMat({ rough: 0.9 }));
      m.position.set(x, WATER_Y - 0.7, z);
      m.visible = false;
      scene.add(m);
      return m;
    });
    if (G.stones[s.id]) raiseStones(s, true);
  }
  for (const t of THORNS) if (G.thorns[t.id]) burnThorns(t, true);
  for (const b of BREAKABLES) if (G.flags["broke_" + b.id]) breakIt(b, true);
}
export function lightLamp(l: RegionLamp, quiet = false): void {
  l.lit = true;
  l.glow!.visible = true;
  l.e!.on = 1;
  G.lamps[l.id] = true;
  if (!quiet) {
    burst(l.x, l.y, l.z, 12);
    AUDIO.chime?.(4);
    for (const h of HOOK.fire) h("lamp", l);
    saveGame();
  }
}
export function raiseStones(s: RegionStoneSet, quiet = false): void {
  s.up = true;
  G.stones[s.id] = true;
  s.meshes!.forEach((m, i) => {
    const pt = s.pts[i];
    if (!pt) return;
    m.visible = true;
    const [x, z] = pt;
    if (quiet) m.position.y = WATER_Y + 0.22;
    else s.anim = 0;
    walkPolyW(
      Array.from({ length: 8 }, (_, k): CoreVec2 => [
        x + Math.cos((k / 8) * TAU) * 0.62,
        z + Math.sin((k / 8) * TAU) * 0.62,
      ]),
      WATER_Y + 0.24,
      null,
      "stone",
    );
  });
  if (s.strip && !s.stripW)
    s.stripW = walkPolyW(s.strip, WATER_Y + 0.24, null, "stone");
  if (!quiet) {
    AUDIO.chime?.(2);
    for (const [x, z] of s.pts)
      for (let i = 0; i < 8; i++)
        PS.n.spawn(
          x + rnd(-0.5, 0.5),
          WATER_Y + 0.05,
          z + rnd(-0.5, 0.5),
          rnd(-0.6, 0.6),
          rnd(1, 2),
          rnd(-0.6, 0.6),
          0.6,
          0.08,
          0.04,
          _pc.set(0xd8ecf4),
          0.7,
          0,
          { grav: 9 },
        );
    for (const h of HOOK.fire) h("stones", s);
    saveGame();
  }
}
export function updateStones(dt: number): void {
  for (const s of STONESETS) {
    if (s.anim === undefined || s.anim === null) continue;
    const anim = (s.anim += dt);
    s.meshes!.forEach((m, i) => {
      const u = clamp((anim - i * 0.18) / 0.7, 0, 1);
      m.position.y = lerp(WATER_Y - 0.7, WATER_Y + 0.22, 1 - (1 - u) ** 3);
    });
    if (s.anim > 2) s.anim = null;
  }
}
export function burnThorns(t: RegionThorn, quiet = false): void {
  t.burnt = true;
  G.thorns[t.id] = true;
  t.col.off = true;
  if (quiet) {
    t.mesh.visible = false;
    return;
  }
  t.burnT = 0;
  AUDIO.burn?.();
  for (const h of HOOK.fire) h("thorns", t);
  saveGame();
}
export function breakIt(b: RulesBreakable, quiet = false): void {
  b.broken = true;
  G.flags["broke_" + b.id] = true;
  if (b.col) b.col.off = true;
  for (const c of b.cols || []) c.off = true;
  if (b.mesh) {
    b.mesh.visible = false;
    const i = UGM.indexOf(b.mesh);
    if (i >= 0) UGM.splice(i, 1);
    scene.remove(b.mesh);
  }
  if (!quiet) {
    AUDIO.crash?.();
    for (let i = 0; i < 40; i++)
      PS.n.spawn(
        b.x + rnd(-1, 1),
        b.y + rnd(0.2, 1.4),
        b.z + rnd(-1, 1),
        rnd(-3, 3),
        rnd(1, 5),
        rnd(-3, 3),
        rnd(0.6, 1.2),
        0.18,
        0.08,
        _pc.set(pick([0x6e6458, 0x8a7a68, 0x5a5048])),
        0.9,
        0,
        { grav: 12, ly: b.ug ? 1 : 0 },
      );
    for (const h of HOOK.fire) h("break", b);
    saveGame();
  }
}
export function updateThorns(dt: number): void {
  for (const t of THORNS) {
    if (t.burnT === undefined || t.burnT === null) continue;
    t.burnT += dt;
    const u = clamp(t.burnT / 1.2, 0, 1);
    t.mesh.scale.set(1, 1 - u * 0.95, 1);
    if (R() < dt * 40 * (1 - u))
      PS.a.spawn(
        t.x + rnd(-t.w / 2, t.w / 2) * Math.cos(t.ry),
        t.y + rnd(0.2, 1.6) * (1 - u),
        t.z - rnd(-t.w / 2, t.w / 2) * Math.sin(t.ry),
        rnd(-0.3, 0.3),
        rnd(0.8, 2),
        rnd(-0.3, 0.3),
        rnd(0.4, 0.8),
        0.18,
        0.04,
        _pc.set(pick([0xff8a2a, 0xffc060, 0xb08aff])),
        1.4,
        0,
        { shape: 2 },
      );
    if (u >= 1) {
      t.mesh.visible = false;
      t.burnT = null;
    }
  }
}
