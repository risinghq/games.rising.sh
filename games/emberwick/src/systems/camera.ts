// ---- camera -------------------------------------------------------------------------------
import { dampA, dampf, rnd } from "../core/shared.js";
import { CAM } from "../registry/cam.js";
import { camera } from "../registry/scene.js";
import { player } from "../registry/placement.js";
import { EDITOR } from "../registry/editor.js";

export function updateCamera(dt: number) {
  if (EDITOR.active) {
    EDITOR.camera(dt);
    return;
  }
  if (CAM.intro) {
    CAM.introA += dt * 0.05;
    const r = 46,
      h = 19;
    camera.position.set(Math.sin(CAM.introA) * r, h, Math.cos(CAM.introA) * r);
    camera.lookAt(0, 3, 0);
    return;
  }
  CAM.yaw = dampA(CAM.yaw, CAM.yawT, CAM.focus ? 1.8 : 7, dt);
  let fx = player.x,
    fy = player.smoothY + 1.0,
    fz = player.z,
    distT = CAM.distT,
    rate = 7;
  const F = CAM.focus,
    T = CAM.talk;
  if (F) {
    fx = F.x;
    fy = F.y;
    fz = F.z;
    if (F.dist) distT = F.dist;
    rate = F.rate ?? 2.6;
  } else if (T) {
    fx = (player.x + T.x) / 2;
    fz = (player.z + T.z) / 2;
    fy = (player.smoothY + T.smoothY) / 2 + 1.0;
    distT = Math.min(CAM.distT, 15);
    rate = 4;
  }
  CAM.dist = dampf(CAM.dist, distT, F ? 2.2 : 5, dt);
  // while the dialogue box covers the lower part of the screen, lift whoever is talking above it
  CAM.dlgK = dampf(
    CAM.dlgK || 0,
    (CAM._dlgEl ||= document.getElementById("dialog"))!.hidden ? 0 : 1,
    2.4,
    dt,
  );
  if (CAM.dlgK > 0.001) {
    const off = CAM.dlgK * CAM.dist * 0.13;
    fx += Math.sin(CAM.yaw) * off;
    fz += Math.cos(CAM.yaw) * off;
  }
  CAM.tgt.x = dampf(CAM.tgt.x, fx, rate, dt);
  CAM.tgt.y = dampf(CAM.tgt.y, fy, Math.min(rate, 5), dt);
  CAM.tgt.z = dampf(CAM.tgt.z, fz, rate, dt);
  const d = CAM.dist * (1 - CAM.inK * 0.1),
    p = CAM.pitch + CAM.inK * 0.06;
  camera.position.set(
    CAM.tgt.x + Math.sin(CAM.yaw) * Math.cos(p) * d,
    CAM.tgt.y + Math.sin(p) * d,
    CAM.tgt.z + Math.cos(CAM.yaw) * Math.cos(p) * d,
  );
  if (CAM.shake > 0.001) {
    CAM.shake = Math.max(0, CAM.shake - dt * 2.2);
    const k = CAM.shake * CAM.shake * 0.5;
    camera.position.x += rnd(-k, k);
    camera.position.y += rnd(-k, k);
    camera.position.z += rnd(-k, k);
  }
  camera.lookAt(CAM.tgt);
}
