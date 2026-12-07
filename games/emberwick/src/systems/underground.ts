// ---- underground: which layer the party is in, the slice between layers, what's shown ----------------
import * as THREE from "three";
import { DEG, R, TAU, V3, clamp, dampf, lerp, rnd } from "../core/shared.js";
import { SU } from "../core/materials/pattern-ids-uniforms.js";
import { wGloam } from "../core/terrain/natural-height.js";
import { camera, renderer, scene } from "../world/scene.js";
import { sky } from "../world/sky.js";
import { UG, UGM, UGP, UGZ } from "../under/state.js";
import { ugFloorAt } from "../under/regions/shapes.js";
import { ugRegionAt } from "../under/regions/lookup.js";
import { V } from "../village/state.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc } from "./particles.js";
import { CUT } from "./cutaway.js";
import { CAM } from "./camera.js";
import { marker } from "./input/state.js";
import { UI } from "../ui/compose.js";
import { G } from "../state.js";

export const SURF: THREE.Object3D[] = []; // every surface mesh, hidden once the party is fully underground
export function collectSurface() {
  SURF.length = 0;
  for (const o of scene.children)
    if (
      (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) &&
      o !== sky &&
      o !== marker &&
      !o.userData.ug
    )
      SURF.push(o);
}
function setSurface(on: boolean) {
  if (UG.surfHidden === !on) return;
  UG.surfHidden = !on;
  for (const o of SURF) o.visible = on;
  sky.visible = on;
}
export function ugZoneAt(x: number, z: number, y: number) {
  const r = ugRegionAt(x, z, y, UG.zone ? 2.0 : 1.6);
  if (!r || !r.zone) return null;
  // the barrow and the cave lie under hills: you only go in through the door, on foot, at floor level
  if (!UG.zone && (r.zone === "crypt" || r.zone === "cave")) {
    if (r.zone === "crypt" && !G.flags.slabOpen) return null;
    if (Math.abs(y - ugFloorAt(r, x, z)) > 0.6) return null;
  }
  return r.zone;
}
function finishSweep() {
  if (UG.dir > 0) setSurface(false);
  SU.uSurfY.value = 1e5;
  UG.dir = 0;
  UG.sweepT = 1;
}
function ugApply(zone: string | null, snap: boolean) {
  const prev = UG.zone;
  UG.zone = zone;
  if (!!prev !== !!zone) {
    UG.sweepT = 0;
    if (zone) UG.dir = 1;
    else {
      UG.dir = -1;
      setSurface(true);
    }
    if (snap) {
      finishSweep();
      UG.k = zone ? 1 : 0;
    }
  }
  if (zone && zone !== prev && UGZ[zone]) {
    UI.showBanner(UGZ[zone].name, UGZ[zone].sub, !!prev);
    if (!snap) UI.partyBanter({ id: zone });
  }
}
export function ugSnap() {
  UG.smY = player.y;
  UG.candT = 0;
  const z = ugZoneAt(player.x, player.z, player.y);
  if (z !== UG.zone) ugApply(z, true);
  else if (UG.dir !== 0) finishSweep();
}
// height of the slice plane: whips down past the rooftops, then lingers through the storey
// the party is standing in and finishes just below their feet
function sliceH(t: number, y0: number) {
  if (t < 0.16) return lerp(y0 + 46, y0 + 12, t / 0.16);
  return y0 + 12 - 13.5 * Math.pow((t - 0.16) / 0.84, 0.8);
}
export function updateUnderground(dt: number) {
  const cand = ugZoneAt(player.x, player.z, player.y);
  if (cand !== UG.zone) {
    UG.candT += dt;
    if (UG.candT > 0.15) {
      ugApply(cand, false);
      UG.candT = 0;
    }
  } else UG.candT = 0;
  // going down the world is sliced away from the top; coming up it builds back from below
  if (UG.dir !== 0) {
    if (!UG.hold) UG.sweepT = Math.min(1, UG.sweepT + dt / 1.35);
    const t = UG.sweepT;
    SU.uSurfY.value = sliceH(UG.dir > 0 ? t : 1 - t, player.smoothY);
    if (t >= 1) finishSweep();
  }
  UG.k = dampf(UG.k, UG.zone ? 1 : 0, 2.4, dt);
  UG.smY = dampf(UG.smY, player.y, 5, dt);
  SU.uUgTop.value = UG.zone ? UG.smY + 3.4 : 1e5;
  SU.uCutK.value = dampf(SU.uCutK.value, UG.zone && CUT.enabled ? 1 : 0, 5, dt);
  const dx = CAM.tgt.x - camera.position.x,
    dz = CAM.tgt.z - camera.position.z,
    dl = Math.hypot(dx, dz) || 1;
  SU.uCamDir.value.set(dx / dl, dz / dl);
  // standing on the ground floor of the inn or the tower you can see down the stairwell into the cellar below
  UG.peek =
    !UG.zone &&
    ((CUT.b === V.inn && CUT.f === 0) || (CUT.b === V.tower && CUT.f === 0));
  const show = !!UG.zone || UG.dir !== 0 || UG.peek;
  if (show !== UG.ugShown) {
    UG.ugShown = show;
    for (const m of UGM) m.visible = show;
  }
  // the painted darkness inside the cave mouth melts away as the party steps into the cave
  if (UGP.curtain) {
    const o = clamp(1 - UG.k * 1.6, 0, 1);
    UGP.curtain.material.opacity = o;
    UGP.curtain.visible = o > 0.01;
  }
}
const UGFX = { mote: 0 };
export function ugEffects(dt: number, _t: number) {
  if (!UG.zone) return;
  UGFX.mote += dt * 7;
  while (UGFX.mote > 1) {
    UGFX.mote--;
    const a = rnd(0, TAU),
      r = rnd(0.5, 8),
      x = player.x + Math.cos(a) * r,
      z = player.z + Math.sin(a) * r;
    const reg = ugRegionAt(x, z, player.y, 2.6);
    if (!reg) continue;
    PS.a.spawn(
      x,
      ugFloorAt(reg, x, z) + rnd(0.3, 2.6),
      z,
      rnd(-0.04, 0.04),
      rnd(-0.02, 0.05),
      rnd(-0.04, 0.04),
      rnd(4, 8),
      0.05,
      0.05,
      _pc.set(UG.zone === "vault" ? 0xd8c8ff : 0xffe2b8),
      0.4,
      0.1,
      { kind: 1, drag: 1.2, ly: 1 },
    );
  }
  if (UG.zone === "cave" && R() < dt * 3) {
    // drips from the dark overhead
    const a = rnd(0, TAU),
      r = rnd(1, 9),
      x = player.x + Math.cos(a) * r,
      z = player.z + Math.sin(a) * r;
    const reg = ugRegionAt(x, z, player.y, 2.6);
    if (reg)
      PS.n.spawn(
        x,
        ugFloorAt(reg, x, z) + 3.3,
        z,
        0,
        -2,
        0,
        0.62,
        0.05,
        0.04,
        _pc.set(0xa8d0e8),
        0.8,
        0.6,
        { grav: 9.8, ly: 1 },
      );
  }
}
export const _pv: THREE.Vector3 = new V3();
export function updateOcclusionUniforms() {
  _pv.set(player.x, player.smoothY + 1.0, player.z).project(camera);
  const bw = renderer.domElement.width,
    bh = renderer.domElement.height;
  SU.uOccC.value.set((_pv.x * 0.5 + 0.5) * bw, (_pv.y * 0.5 + 0.5) * bh);
  const depth =
    _pv
      .set(player.x, player.smoothY + 1.0, player.z)
      .applyMatrix4(camera.matrixWorldInverse).z * -1;
  const focal = bh / (2 * Math.tan((camera.fov * DEG) / 2));
  SU.uOccR.value =
    ((2.3 * (1 + wGloam(player.x, player.z) * 0.9)) / Math.max(depth, 1)) *
    focal;
  const dx = camera.position.x - player.x,
    dz = camera.position.z - player.z,
    dl = Math.hypot(dx, dz) || 1;
  SU.uOccP.value.set(player.x, player.smoothY, player.z);
  SU.uOccDir.value.set(dx / dl, dz / dl);
}
