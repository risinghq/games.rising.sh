import { updateDecor } from "../decor/index.js";
import { Env } from "../environment/index.js";
import { TU } from "../geometry/uniforms.js";
import { DEG, clamp, lerp } from "../util.js";
import { facing, panelRects, placeCamera } from "./camera.js";
import { el } from "./dom.js";
import { toastPlain } from "./hud.js";
import { pointers } from "./input/pointer.js";
import { updateMarks } from "./marks.js";
import { quizAnswer } from "./quiz/index.js";
import {
  Game,
  REDUCED,
  persist,
  requireRenderer,
  stage,
  view,
} from "./state.js";
import type { HerbEntry } from "./save.js";

/* ---------------- frame loop ---------------- */
const MAX_FRAME_SECONDS = 0.05;
const SLOW_FRAME_SECONDS = 0.034;
const SLOW_FRAMES_BEFORE_DOWNSCALE = 90;

let last = 0,
  slowFrames = 0;

export function loop(now: number): void {
  requestAnimationFrame(loop);
  let dt = Math.min(MAX_FRAME_SECONDS, last ? (now - last) / 1000 : 0.016);
  last = now;
  Game.paused = !el.guide.hidden || !el.help.hidden;
  if (Game.paused) dt = 0;
  Game.time += dt;
  tickQuizTimer();
  tickWind(Game.time);
  tickGrowth(dt);
  tickCamera(dt);
  Env.update(dt, Game.time);
  const grow = TU.uGrow.value;
  for (const d of Game.decorA) updateDecor(d, Game.time, grow);
  for (const d of Game.decorB) updateDecor(d, Game.time, grow);
  nudgePlayer(Game.time);
  render();
  adaptResolution(dt);
}

function tickQuizTimer(): void {
  const Q = Game.quiz;
  if (Game.mode !== "quiz-ask" || !Q) return;
  const left = Q.limit - (Game.time - Q.t0);
  el.qFill.style.transform = `scaleX(${clamp(left / Q.limit, 0, 1).toFixed(4)})`;
  if (left <= 0) quizAnswer(null);
}

function tickWind(t: number): void {
  const gust = Math.exp(-(t - Game.gustT) * 1.1);
  TU.uTime.value = t;
  TU.uWind.value = 0.13 + Game.gustS * gust;
  TU.uFlutter.value = 0.045 + Game.gustS * 0.15 * gust;
}

function tickGrowth(dt: number): void {
  const g = Game.grow;
  if (!g) return;
  g.t += dt;
  const k = clamp(g.t / g.dur, 0, 1);
  TU.uGrow.value = lerp(g.from, g.to, g.ease(k));
  if (k >= 1) {
    Game.grow = null;
    g.onDone?.();
  }
}

function tickCamera(dt: number): void {
  const idleAdmire =
    Game.mode === "admire" &&
    !pointers.size &&
    Game.time - Game.lastInput > 2.5;
  if (!REDUCED && Game.mode === "title") view.taz += dt * 0.07;
  if (!REDUCED && idleAdmire) view.taz += dt * 0.08;
  const f = 1 - Math.exp(-dt * 12);
  view.az += (view.taz - view.az) * f;
  view.el += (view.tel - view.el) * f;
  view.zoom += (view.tzoom - view.zoom) * f;
  view.px += (view.tpx - view.px) * f;
  view.py += (view.tpy - view.py) * f;
}

/** Glows the hint button after a long stall and points a player at the far side. */
function nudgePlayer(t: number): void {
  if (Game.mode !== "play" || !Game.level) {
    el.hint.classList.remove("glow");
    return;
  }
  const idle = t - Math.max(Game.lastFindT, Game.lastInput);
  if (t - Game.lastFindT > 28 && Game.save.hints > 0)
    el.hint.classList.add("glow");
  if (Game.nudged || idle <= 9 || t - Game.lastFindT <= 14) return;
  const left = Game.level.diffs.filter((d) => !d.found);
  if (left.length && left.every((d) => facing(d.anchor) < -0.15)) {
    Game.nudged = true;
    toastPlain("The rest are round the back. Drag to turn the trees.", 3600);
  }
}

function adaptResolution(dt: number): void {
  if (dt > SLOW_FRAME_SECONDS) slowFrames++;
  else slowFrames = Math.max(0, slowFrames - 1);
  if (slowFrames <= SLOW_FRAMES_BEFORE_DOWNSCALE || stage.pixelRatio <= 1)
    return;
  const renderer = requireRenderer();
  stage.pixelRatio = Math.max(1, stage.pixelRatio - 0.25);
  renderer.setPixelRatio(stage.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  slowFrames = 0;
}

function render(): void {
  const renderer = requireRenderer();
  const W = window.innerWidth,
    H = window.innerHeight;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W, H);
  renderer.clear(true, true, true);
  renderer.setScissorTest(true);
  const rects = panelRects();
  const pr = renderer.getPixelRatio();
  for (const side of ["A", "B"] as const) {
    const r = rects[side];
    if (r.width < 3 || r.height < 3) continue;
    if (side === "B" && el.app.classList.contains("single") && r.width < 20)
      continue;
    placeCamera(r.width / r.height);
    if (Game.treeA) Game.treeA.visible = side === "A";
    if (Game.treeB) Game.treeB.visible = side === "B";
    TU.uSunDirV.value
      .copy(Env.sunDirection)
      .transformDirection(stage.camera.matrixWorldInverse);
    Env.setPointScale(
      (r.height * pr) / (2 * Math.tan((stage.camera.fov * DEG) / 2)),
    );
    const y = H - r.bottom;
    renderer.setViewport(r.left, y, r.width, r.height);
    renderer.setScissor(r.left, y, r.width, r.height);
    renderer.render(stage.scene, stage.camera);
    if (side === "A" && Game.captureThumb) captureThumb(r, pr);
    updateMarks(side, r);
  }
}

const THUMB_W = 168;
const THUMB_H = 210;

/** Crops panel A's pixels into the herbarium entry's thumbnail. */
function captureThumb(r: DOMRect, pr: number): void {
  const entry: HerbEntry = Game.captureThumb!;
  Game.captureThumb = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = THUMB_W;
    canvas.height = THUMB_H;
    let sw = r.width * pr,
      sh = r.height * pr,
      sx = r.left * pr,
      sy = r.top * pr;
    const want = THUMB_W / THUMB_H;
    if (sw / sh > want) {
      const nw = sh * want;
      sx += (sw - nw) / 2;
      sw = nw;
    } else {
      const nh = sw / want;
      sy += (sh - nh) / 2;
      sh = nh;
    }
    canvas
      .getContext("2d")!
      .drawImage(
        requireRenderer().domElement,
        sx,
        sy,
        sw,
        sh,
        0,
        0,
        THUMB_W,
        THUMB_H,
      );
    entry.thumb = canvas.toDataURL("image/jpeg", 0.74);
    persist();
  } catch {
    /* thumbnails are optional */
  }
}
