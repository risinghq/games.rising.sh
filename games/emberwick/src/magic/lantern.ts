import * as THREE from "three";
import { PI, R, V3, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, torus } from "../core/geometry/primitives.js";
import { addEmitter } from "../core/emitters.js";
import { MET } from "../props/context.js";
import { withLocal } from "../core/geometry/building-state.js";
import { UG } from "../under/state.js";
import { charMatFree } from "../chars/models/parts.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { NIGHT } from "../systems/lighting/light-pool.js";
import { CUT } from "../systems/cutaway.js";
import { G } from "../state.js";
import { MAGIC } from "./magic-types-config.js";
import { HEART_TINT } from "../scenes/shared.js";

// ---- the lantern -----------------------------------------------------------------------------------------------
export function giveLantern(): void {
  if (MAGIC.lantern || !player) return;
  const arm = player.rig.armL,
    b = new Batch();
  withLocal(() => {
    B.to(b);
    B.occ = 0;
    box(0, -0.05, 0, 0.02, 0.12, 0.02, MET.iron);
    B.push(0, -0.3, 0.05, 0);
    box(0, 0, 0, 0.17, 0.03, 0.17, MET.iron, PAT.METAL);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      box(sx * 0.07, 0.02, sz * 0.07, 0.022, 0.2, 0.022, MET.brass, PAT.METAL);
    box(0, 0.03, 0, 0.13, 0.17, 0.13, 0xfff0c8, PAT.LEAD, { em: -0.2 });
    cyl(0, 0.21, 0, 0.02, 0.11, 0.08, 4, MET.brass, PAT.METAL, { r0: PI / 4 });
    torus(0, 0.31, 0, 0.035, 0.008, 3, 8, MET.iron, 0);
    B.pop();
  });
  const pm = new THREE.Mesh(b.toGeometry(), charMatFree);
  pm.castShadow = true;
  const g = new THREE.Group();
  g.position.set(0, -0.62 * 1, 0.02);
  g.add(pm);
  MAGIC.glowMat = new THREE.MeshBasicMaterial({
    color: 0xffb050,
    transparent: true,
    opacity: 0.95,
  });
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.045, 1),
    MAGIC.glowMat,
  );
  core.position.set(0, -0.26, 0.05);
  g.add(core);
  arm.add(g);
  MAGIC.lantern = g;
  MAGIC.core = core;
  if (!MAGIC.lanternE)
    MAGIC.lanternE = addEmitter(0, 0, 0, {
      color: 0xffa04a,
      int: 2,
      range: 7,
      flick: 0.12,
      glow: 0.45,
      prio: 5,
    });
  MAGIC.lanternE!.dynamic = true;
  MAGIC.lanternE!.on = 1;
  player.act = "lantern";
}
export function initMagic(): void {
  const e = (MAGIC.lanternE = addEmitter(0, -50, 0, {
    color: 0xffa04a,
    int: 2,
    range: 7,
    flick: 0.12,
    glow: 0.45,
    prio: 5,
  }));
  e.dynamic = true;
  e.on = 0;
}
export const _lp = new V3();
export function updateLantern(dt: number, t: number): void {
  if (!MAGIC.lantern) return;
  MAGIC.core!.getWorldPosition(_lp);
  const e = MAGIC.lanternE!,
    k = G.flame / Math.max(1, G.flameMax);
  e.p.copy(_lp);
  e.int =
    (0.5 + k * 1.8) *
    (0.55 + Math.max(NIGHT, UG.k) * 0.9) *
    (MAGIC.drawing ? 1.8 : 1);
  e.range = 5 + k * 4;
  e.b = CUT.b;
  e.f = CUT.f;
  MAGIC.core!.scale.setScalar(0.5 + k * 0.8 + Math.sin(t * 11) * 0.05);
  MAGIC.glowMat!.color.setHex(MAGIC.tint ?? 0xffb050);
  e.color.setHex(MAGIC.tint === HEART_TINT ? 0xffc060 : 0xffa04a);
  if (MAGIC.tint === HEART_TINT) e.int *= 1.35;
  if (R() < dt * (1 + k * 4))
    PS.a.spawn(
      _lp.x,
      _lp.y + 0.05,
      _lp.z,
      rnd(-0.1, 0.1),
      rnd(0.2, 0.5),
      rnd(-0.1, 0.1),
      rnd(0.4, 0.8),
      0.07,
      0.01,
      _pc.set(MAGIC.tint ?? 0xffb050),
      1.2,
      0,
      { shape: 2, ly: UG.zone ? 1 : 0 },
    );
}
