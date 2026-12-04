import type * as THREE from "three";
import type { Side } from "../differences/types.js";
import { DEG, V3, angDiff, clamp } from "../util.js";
import { el } from "./dom.js";
import { Game, stage, view } from "./state.js";

/* ---------------- camera ---------------- */
const _cd = new V3(),
  _cr = new V3(),
  _cf = new V3(),
  _pv = new V3(),
  _pv2 = new V3();

/** Where a world point lands in a panel, and how large a sphere around it looks. */
export interface Projected {
  x: number;
  y: number;
  r: number;
  /** In front of the camera. */
  vis: boolean;
}

export function baseDist(aspect: number): number {
  const F = Game.frame,
    vf = (stage.camera.fov * DEG) / 2,
    hf = Math.atan(Math.tan(vf) * aspect);
  return (
    Math.max(
      (F.H * 0.5 + 0.45) / Math.tan(vf),
      (F.halfW + 0.3) / Math.tan(hf),
    ) *
      0.99 +
    F.halfW * 0.34
  );
}

export function placeCamera(aspect: number): void {
  const base = baseDist(aspect),
    dist = base * view.zoom;
  const ce = Math.cos(view.el);
  _cd.set(Math.sin(view.az) * ce, Math.sin(view.el), Math.cos(view.az) * ce);
  _cr.set(Math.cos(view.az), 0, -Math.sin(view.az));
  _cf
    .set(Game.frame.cx, Game.frame.H * 0.47 + view.py * base, Game.frame.cz)
    .addScaledVector(_cr, view.px * base);
  stage.camera.position.copy(_cf).addScaledVector(_cd, dist);
  stage.camera.lookAt(_cf);
  stage.camera.aspect = aspect;
  stage.camera.updateProjectionMatrix();
  stage.camera.updateMatrixWorld();
}

export function project(
  p: THREE.Vector3,
  radius: number,
  rect: DOMRect,
): Projected {
  placeCamera(rect.width / rect.height);
  _pv.copy(p).project(stage.camera);
  const x = (_pv.x * 0.5 + 0.5) * rect.width,
    y = (-_pv.y * 0.5 + 0.5) * rect.height;
  _pv2.copy(p).addScaledVector(_cr, radius).project(stage.camera);
  const x2 = (_pv2.x * 0.5 + 0.5) * rect.width,
    y2 = (-_pv2.y * 0.5 + 0.5) * rect.height;
  return { x, y, r: Math.hypot(x2 - x, y2 - y), vis: _pv.z < 1 };
}

/** 1 when the point faces the camera, -1 when it is on the far side of the tree. */
export function facing(p: THREE.Vector3): number {
  const x = p.x - Game.frame.cx,
    z = p.z - Game.frame.cz,
    hd = Math.hypot(x, z);
  if (hd < 0.45) return 1;
  return (x * Math.sin(view.az) + z * Math.cos(view.az)) / hd;
}

export function clampView(): void {
  view.tzoom = clamp(view.tzoom, 0.24, 1.4);
  view.tel = clamp(view.tel, -0.06, 0.95);
  const F = Game.frame,
    base = Math.max(1, baseDist(1));
  const mx = (F.halfW + 1) / base,
    my = (F.H * 0.55) / base;
  view.tpx = clamp(view.tpx, -mx, mx);
  view.tpy = clamp(view.tpy, -my, my);
}

export function resetView(): void {
  view.taz = view.az + angDiff(view.az, 0);
  view.tel = 0.075;
  view.tzoom = 1;
  view.tpx = 0;
  view.tpy = 0;
  if (Game.mode === "title") titleFraming();
}

export function titleFraming(): void {
  if (Game.layout === "portrait") {
    view.tpx = 0;
    view.tpy = 0.1;
    view.tzoom = 1.18;
  } else {
    view.tpx = -0.25;
    view.tpy = 0.03;
    view.tzoom = 1.2;
  }
}

/* ---------------- layout ---------------- */
export function computeLayout(): void {
  const portrait = window.innerHeight > window.innerWidth * 1.02;
  Game.layout = portrait ? "portrait" : "landscape";
  el.app.classList.toggle("portrait", portrait);
  if (stage.renderer)
    stage.renderer.setSize(window.innerWidth, window.innerHeight, false);
  if (Game.mode === "title") titleFraming();
}

export function panelRects(): Record<Side, DOMRect> {
  return { A: el.pA.getBoundingClientRect(), B: el.pB.getBoundingClientRect() };
}
