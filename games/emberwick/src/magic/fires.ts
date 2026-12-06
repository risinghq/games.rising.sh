import * as THREE from "three";
import { V3, makeRng } from "../core/shared.js";
import { worldMat } from "../core/materials/world_material.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { cyl, sph } from "../core/geometry/primitives.js";
import { addEmitter } from "../core/emitters.js";
import type { GeomFireSource } from "../props/context.js";
import { FIRES } from "../props/context.js";
import { withLocal } from "../core/geometry/building_state.js";
import { scene } from "../world/scene.js";
import type { RegionKFire } from "../core/kfires.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { burst } from "../systems/particles.js";
import { CUT } from "../systems/cutaway.js";
import { G } from "../state.js";
import { FIRE_COL, FIRE_LIGHT } from "./magic-types-config.js";
import { AUDIO } from "../audio/audio.js";

// Live flames for every kindle-able fire.
function flameMesh(kind: string, s: number, mat: THREE.Material): THREE.Mesh {
  const b = new Batch(),
    cols = FIRE_COL[kind] || FIRE_COL.hearth,
    fr = makeRng(Math.floor(s * 1000) + kind.length * 77);
  withLocal(() => {
    B.to(b);
    B.occ = 0;
    const n = kind === "candle" ? 3 : 6;
    const em = kind === "ghost" || kind === "gloam" ? 1.9 : 3.0;
    for (let i = 0; i < n; i++)
      cyl(
        (fr() - 0.5) * 0.34 * s,
        0,
        (fr() - 0.5) * 0.18 * s,
        0,
        (0.06 + fr() * 0.06) * s,
        (0.24 + fr() * 0.32) * s,
        5,
        cols[i % 3],
        0,
        { em, occ: 0 },
      );
    sph(0, 0.02, 0, 0.13 * s, cols[1], 0, {
      em: em + 0.5,
      det: 0,
      sy: 0.55,
      occ: 0,
    });
  });
  const m = new THREE.Mesh(b.toGeometry(), mat);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
const FIRE_MATS: { s: THREE.Material | null; u: THREE.Material | null } = {
  s: null,
  u: null,
};
export function initFires(): void {
  for (const f of KFIRES) fireVisual(f);
}
const isBeacon = (f: RegionKFire) => f.kind === "beacon";
const isCandle = (f: RegionKFire) => f.kind === "candle";

function addFireLight(f: RegionKFire) {
  f.e = addEmitter(f.x, f.y + 0.35 * f.s, f.z, {
    color: f.color ?? FIRE_LIGHT[f.kind] ?? 0xff8c3c,
    int: f.int ?? (isBeacon(f) ? 16 : isCandle(f) ? 3 : 8 * f.s),
    range: f.range ?? (isBeacon(f) ? 16 : isCandle(f) ? 5 : 8),
    flick: 0.3,
    glow: isCandle(f) ? 0.4 : 1.2 * f.s,
    prio: isBeacon(f) || f.kind === "wayfire" ? 2 : 1,
    b: f.b ?? null,
    f: f.f,
    ug: !!f.ug,
    zone: f.zone,
  });
}

function registerFireSource(f: RegionKFire) {
  const src: GeomFireSource = {
    p: new V3(f.x, f.y + 0.1, f.z),
    s: f.s,
    b: f.b ?? null,
    f: f.f!,
    ug: !!f.ug,
    kf: f,
    forge: f.kind === "forge",
  };
  FIRES.push(src);
}

/** The live flame, its light and its embers; fires a custom area adds later come through here too. */
export function fireVisual(
  f: RegionKFire,
  parent: THREE.Object3D = scene,
): void {
  if (f.kind === "wisp") return;
  if (!FIRE_MATS.s) {
    FIRE_MATS.s = worldMat({ rough: 1 });
    FIRE_MATS.u = worldMat({ rough: 1, ug: true });
  }
  f.mesh = flameMesh(
    f.kind,
    f.s * (isBeacon(f) ? 1.6 : 1),
    (f.ug ? FIRE_MATS.u : FIRE_MATS.s)!,
  );
  f.mesh.position.set(f.x, f.y, f.z);
  if (f.ug) f.mesh.userData.ug = f.zone || "cave";
  parent.add(f.mesh);
  f.base = 0.85 + Math.random() * 0.3;
  // The emitter and source are built in world space, whatever builder transform is active.
  const saved = B.m.clone();
  B.m.identity();
  addFireLight(f);
  registerFireSource(f);
  B.m.copy(saved);
  if (G.fires[f.id] !== undefined) f.lit = G.fires[f.id];
  setFireLit(f, f.lit, true);
}
export function setFireLit(f: RegionKFire, lit: boolean, quiet = false): void {
  f.lit = !!lit;
  if (f.mesh) f.mesh.visible = f.lit;
  if (f.e) f.e.on = f.lit ? 1 : 0;
  if (!quiet) {
    G.fires[f.id] = f.lit;
    if (f.lit) {
      burst(f.x, f.y + 0.2, f.z, 26);
      AUDIO.whoosh?.(f.kind);
    }
  }
}
export function fireById(id: string): RegionKFire | undefined {
  return KFIRES.find((f) => f.id === id);
}
export function updateFires(dt: number, t: number): void {
  for (const f of KFIRES) {
    if (!f.mesh || !f.lit) continue;
    let vis = true;
    if (f.ug) vis = UG.ugShown;
    else if (UG.surfHidden || UG.dir > 0) vis = false;
    else if (CUT.enabled && f.b && CUT.b === f.b && f.f! > CUT.f) vis = false;
    f.mesh.visible = vis;
    if (vis) {
      const k =
          1 +
          Math.sin(t * 9 + f.base! * 10) * 0.07 +
          Math.sin(t * 13.7 + f.base! * 4) * 0.05,
        sc = f.small ? 0.35 : 1;
      f.mesh.scale.set(sc, k * f.base! * sc, sc);
    }
  }
}
