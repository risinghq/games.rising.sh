// ============================================================================
//  Boot & main loop
// ============================================================================
import { DEG, IS_TOUCH } from "../core/shared.js";
import { camera, renderer } from "../registry/scene.js";
import { PUni } from "../systems/particles.js";
import { READY } from "./ready.js";

interface EditorFps {
  ms: number;
  acc: number;
  n: number;
  win: number;
  cool: number;
}
export interface EditorRunOptions {
  auto?: boolean;
  choices?: number[];
  until?: () => boolean;
}
export interface EditorRunResult {
  t: number;
  x: number;
  y: number;
  z: number;
  b: unknown;
  ug: unknown;
  m: unknown;
  scene: unknown;
  dlg: unknown;
  flame: number;
  warm: number;
  log: unknown;
}

export const MAX_DPR: number = Math.min(
  window.devicePixelRatio || 1,
  IS_TOUCH ? 1.75 : 2,
);
export const BOOT_PIXEL_RATIO_CAP = IS_TOUCH ? 1.5 : 1.75;
const NARROW_ASPECT = 0.8;
const NARROW_FOV = 46;
const WIDE_FOV = 36;

export const nextFrame = (): Promise<void> =>
  new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

export function resize(): void {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < NARROW_ASPECT ? NARROW_FOV : WIDE_FOV;
  camera.updateProjectionMatrix();
  PUni.uScale.value =
    renderer.domElement.height / (2 * Math.tan((camera.fov * DEG) / 2));
}

// ---- adaptive resolution: lower the pixel ratio when frames run slow, raise it when there is headroom ----
export const FPS: EditorFps = { ms: 16, acc: 0, n: 0, win: 0, cool: 3 };
const FPS_SMOOTHING = 0.05;
const FPS_WINDOW_SECONDS = 2;
const SLOW_FRAME_MS = 26;
const FAST_FRAME_MS = 13;
const PIXEL_RATIO_STEP = 0.25;
const MIN_PIXEL_RATIO = 1;
const COOLDOWN_AFTER_DROP = 3;
const COOLDOWN_AFTER_RAISE = 5;

export function adaptResolution(dt: number): void {
  FPS.ms = FPS.ms * (1 - FPS_SMOOTHING) + dt * 1000 * FPS_SMOOTHING;
  FPS.win += dt;
  FPS.cool -= dt;
  if (!READY || FPS.win <= FPS_WINDOW_SECONDS || FPS.cool >= 0) return;
  FPS.win = 0;
  const pixelRatio = renderer.getPixelRatio();
  if (FPS.ms > SLOW_FRAME_MS && pixelRatio > MIN_PIXEL_RATIO) {
    renderer.setPixelRatio(
      Math.max(MIN_PIXEL_RATIO, pixelRatio - PIXEL_RATIO_STEP),
    );
    resize();
    FPS.cool = COOLDOWN_AFTER_DROP;
  } else if (FPS.ms < FAST_FRAME_MS && pixelRatio < MAX_DPR) {
    renderer.setPixelRatio(Math.min(MAX_DPR, pixelRatio + PIXEL_RATIO_STEP));
    resize();
    FPS.cool = COOLDOWN_AFTER_RAISE;
  }
}
