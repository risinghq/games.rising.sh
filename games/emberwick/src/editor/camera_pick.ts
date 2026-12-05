// ---- the camera -------------------------------------------------------------------------------------------------------------
import * as THREE from "three";
import { V3, clamp, dampA, dampf } from "../core/shared.js";
import { WATER_Y } from "../core/physics.js";
import { WORLD } from "../core/terrain/layout.js";
import { segDist } from "../core/terrain/natural_height.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { camera, renderer } from "../world/scene.js";
import { CAM } from "../systems/camera.js";
import { AK } from "../areas/catalogue/kinds.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import type { EditorHandle } from "../areas/types.js";
import type { EditorPick } from "./types_state.js";
import { EDIT } from "./types_state.js";
import { edSelHandle } from "./selection.js";
import { EDITOR_DIST_MAX, EDITOR_DIST_MIN } from "./input/constants.js";

export function editorCamera(dt: number) {
  const C = EDIT.cam,
    K = EDIT.keys,
    typing = EDIT.typing;
  let fw = 0,
    rt = 0,
    turn = 0;
  if (!typing) {
    if (K.has("KeyW") || K.has("ArrowUp")) fw += 1;
    if (K.has("KeyS") || K.has("ArrowDown")) fw -= 1;
    if (K.has("KeyD") || K.has("ArrowRight")) rt += 1;
    if (K.has("KeyA") || K.has("ArrowLeft")) rt -= 1;
    if (K.has("KeyE")) turn += 1;
    if (K.has("KeyQ")) turn -= 1;
  }
  const sp =
    (8 + C.dist * 0.9) * (K.has("ShiftLeft") || K.has("ShiftRight") ? 2.4 : 1);
  const fx = -Math.sin(C.yaw),
    fz = -Math.cos(C.yaw),
    rx = Math.cos(C.yaw),
    rz = -Math.sin(C.yaw);
  if (fw || rt) C.goal = null;
  if (C.goal) {
    C.tx = dampf(C.tx, C.goal.x, 5, dt);
    C.tz = dampf(C.tz, C.goal.z, 5, dt);
    if (Math.hypot(C.tx - C.goal.x, C.tz - C.goal.z) < 0.05) C.goal = null;
  }
  C.tx += (fx * fw + rx * rt) * sp * dt;
  C.tz += (fz * fw + rz * rt) * sp * dt;
  C.yawT += turn * 1.7 * dt;
  const wx = C.tx - WORLD.cx,
    wz = C.tz - WORLD.cz,
    wr = Math.hypot(wx, wz),
    lim = WORLD.r + 10;
  if (wr > lim) {
    C.tx = WORLD.cx + (wx / wr) * lim;
    C.tz = WORLD.cz + (wz / wr) * lim;
  }
  C.yaw = dampA(C.yaw, C.yawT, 12, dt);
  C.pitch = dampf(C.pitch, C.pitchT, 10, dt);
  C.dist = dampf(C.dist, C.distT, 10, dt);
  C.ty = dampf(C.ty, Math.max(terrainH(C.tx, C.tz), WATER_Y) + 1, 6, dt);
  const cp = Math.cos(C.pitch),
    d = C.dist;
  camera.position.set(
    C.tx + Math.sin(C.yaw) * cp * d,
    C.ty + Math.sin(C.pitch) * d,
    C.tz + Math.cos(C.yaw) * cp * d,
  );
  camera.lookAt(C.tx, C.ty, C.tz);
  CAM.tgt.set(C.tx, C.ty, C.tz);
  CAM.yaw = C.yaw;
}
export function edFly(x: number, z: number, dist?: number) {
  const C = EDIT.cam;
  C.goal = { x, z };
  if (dist) C.distT = clamp(dist, EDITOR_DIST_MIN, EDITOR_DIST_MAX);
}

// ---- picking: what's under the mouse ------------------------------------------------------------------------------------------
const _eray = new THREE.Raycaster(),
  _endc = new THREE.Vector2(),
  _ev = new V3();
function edRay(cx: number, cy: number) {
  const r = renderer.domElement.getBoundingClientRect();
  _endc.set(
    ((cx - r.left) / r.width) * 2 - 1,
    -((cy - r.top) / r.height) * 2 + 1,
  );
  _eray.setFromCamera(_endc, camera);
  return _eray.ray;
}
// where the mouse ray meets the ground (marching over the height field)
export function edGround(cx: number, cy: number) {
  const ray = edRay(cx, cy),
    o = ray.origin,
    d = ray.direction;
  let t = 0.5,
    prev = 0;
  const above = (t2: number) =>
    o.y +
    d.y * t2 -
    Math.max(terrainH(o.x + d.x * t2, o.z + d.z * t2), WATER_Y);
  if (above(t) < 0) return null;
  while (t < 900) {
    const step = 0.4 + t * 0.012;
    prev = t;
    t += step;
    if (above(t) < 0) {
      let a = prev,
        b = t;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (above(m) < 0) b = m;
        else a = m;
      }
      const x = o.x + d.x * b,
        z = o.z + d.z * b;
      return { x, z, y: Math.max(terrainH(x, z), WATER_Y) };
    }
  }
  return null;
}
export function edScreen(x: number, y: number, z: number) {
  const r = renderer.domElement.getBoundingClientRect();
  _ev.set(x, y, z).project(camera);
  if (_ev.z > 1) return null;
  return {
    x: r.left + (_ev.x * 0.5 + 0.5) * r.width,
    y: r.top + (-_ev.y * 0.5 + 0.5) * r.height,
  };
}
const offBy = (s: { x: number; y: number } | null, cx: number, cy: number) =>
  s ? Math.hypot(s.x - cx, s.y - cy) : Infinity;
// the area's own pin
function pinPick(cx: number, cy: number): EditorPick | null {
  const a = EDIT.area;
  if (!a || !a.hdr) return null;
  const s = edScreen(a.hdr.x, terrainH(a.hdr.x, a.hdr.z) + 3.2, a.hdr.z);
  return offBy(s, cx, cy) < 16 ? { pin: a } : null;
}
// handles on the selected line
function pointPick(cx: number, cy: number): EditorPick | null {
  const sh = edSelHandle();
  if (!sh || !AK[sh.obj.kind].multi) return null;
  const hdr = EDIT.area!.hdr!;
  const pts = sh.obj.p.points || [];
  for (let i = 0; i < pts.length; i++) {
    const x = hdr.x + pts[i][0],
      z = hdr.z + pts[i][1];
    if (offBy(edScreen(x, terrainH(x, z) + 0.3, z), cx, cy) < 13)
      return { point: i, h: sh };
  }
  return null;
}
// anything solid under the last ray
function solidPick(): EditorHandle | null {
  const groups = [];
  for (const ar of AREAS.list)
    for (const h of ar.handles)
      if (h.group && h.group.children.length) groups.push(h.group);
  if (!groups.length) return null;
  for (const it of _eray.intersectObjects(groups, true)) {
    let g: THREE.Object3D | null = it.object;
    while (g && !g.userData.h) g = g.parent;
    if (g && g.visible !== false) return g.userData.h;
  }
  return null;
}
// how far a line on the ground runs from `gp`, in units of its half-width; `h` must have resolved points
function lineDist(h: EditorHandle, gp: { x: number; z: number }): number {
  const o = h.o!,
    pts = o.pts!;
  const w = h.obj.kind === "path" ? o.P.width! / 2 + 0.3 : 0.7;
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = segDist(gp.x, gp.z, pts[i], pts[i + 1]) / w;
    if (d < best) best = d;
  }
  return best;
}
// things you can't see (lights, haunts, cleared or levelled ground) by their markers; lines on the ground by where they run
function groundPick(cx: number, cy: number) {
  const gp = edGround(cx, cy);
  let mark = null,
    md = 16,
    line = null,
    ld = 1;
  for (const ar of AREAS.list)
    for (const h of ar.handles) {
      if (!h.anchor) continue;
      if (AK[h.obj.kind].multi && gp && h.o && h.o.pts) {
        const d = lineDist(h, gp);
        if (d < ld) [ld, line] = [d, h];
      } else if (ED_MARKED.has(h.obj.kind)) {
        const d = offBy(
          edScreen(h.anchor.x, h.anchor.y + 0.5, h.anchor.z),
          cx,
          cy,
        );
        if (d < md) [md, mark] = [d, h];
      }
    }
  return { mark, line };
}
export function edPick(cx: number, cy: number): EditorPick | null {
  const pin = pinPick(cx, cy) ?? pointPick(cx, cy);
  if (pin) return pin;
  const hit = solidPick();
  const { mark, line } = groundPick(cx, cy);
  const h = mark ?? hit ?? line;
  return h ? { h } : null;
}
export const ED_MARKED = new Set([
  "light",
  "gloam",
  "clear",
  "flatten",
  "pond",
  "flowers",
  "grove",
  "chickens",
  "sheep",
  "ducks",
  "bats",
]);
