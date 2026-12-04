import { Env } from "../environment.js";
import { facing, panelRects, placeCamera } from "./camera.js";
import { toastPlain, updateMarks } from "./hud.js";
import { pointers } from "./input.js";
import { quizAnswer } from "./quiz.js";
import { Game, REDUCED, el, persist, stage, view } from "./state.js";
import { TU } from "../geometry/uniforms.js";
import { updateDecor } from "../models.js";
import { DEG, clamp, lerp } from "../util.js";

/* ---------------- frame loop ---------------- */
let last = 0,
  slowFrames = 0;
export function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  Game.paused = !el.guide.hidden || !el.help.hidden;
  if (Game.paused) dt = 0;
  Game.time += dt;
  if (Game.mode === "quiz-ask" && Game.quiz) {
    const Q = Game.quiz,
      left = Q.limit - (Game.time - Q.t0);
    el.qFill.style.transform = `scaleX(${clamp(left / Q.limit, 0, 1).toFixed(4)})`;
    if (left <= 0) quizAnswer(null);
  }
  const t = Game.time;
  TU.uTime.value = t;
  TU.uWind.value = 0.13 + Game.gustS * Math.exp(-(t - Game.gustT) * 1.1);
  TU.uFlutter.value =
    0.045 + Game.gustS * 0.15 * Math.exp(-(t - Game.gustT) * 1.1);
  if (Game.grow) {
    const g = Game.grow;
    g.t += dt;
    const k = clamp(g.t / g.dur, 0, 1);
    TU.uGrow.value = lerp(g.from, g.to, g.ease(k));
    if (k >= 1) {
      Game.grow = null;
      if (g.onDone) g.onDone();
    }
  }
  if (Game.mode === "title" && !REDUCED) view.taz += dt * 0.07;
  if (
    Game.mode === "admire" &&
    !REDUCED &&
    !pointers.size &&
    t - Game.lastInput > 2.5
  )
    view.taz += dt * 0.08;
  const f = 1 - Math.exp(-dt * 12);
  view.az += (view.taz - view.az) * f;
  view.el += (view.tel - view.el) * f;
  view.zoom += (view.tzoom - view.zoom) * f;
  view.px += (view.tpx - view.px) * f;
  view.py += (view.tpy - view.py) * f;
  Env.update(dt, t);
  Env.placeSun();
  const grow = TU.uGrow.value;
  for (const d of Game.decorA) updateDecor(d, t, grow);
  for (const d of Game.decorB) updateDecor(d, t, grow);
  // gentle nudges
  if (Game.mode === "play") {
    const idle = t - Math.max(Game.lastFindT, Game.lastInput);
    if (t - Game.lastFindT > 28 && Game.save.hints > 0)
      el.hint.classList.add("glow");
    if (!Game.nudged && idle > 9 && t - Game.lastFindT > 14) {
      const left = Game.level.diffs.filter((d) => !d.found);
      if (left.length && left.every((d) => facing(d.anchor) < -0.15)) {
        Game.nudged = true;
        toastPlain(
          "The rest are round the back. Drag to turn the trees.",
          3600,
        );
      }
    }
  } else el.hint.classList.remove("glow");
  render();
  // adaptive resolution
  if (dt > 0.034) slowFrames++;
  else slowFrames = Math.max(0, slowFrames - 1);
  if (slowFrames > 90 && stage.pixelRatio > 1) {
    stage.pixelRatio = Math.max(1, stage.pixelRatio - 0.25);
    stage.renderer.setPixelRatio(stage.pixelRatio);
    stage.renderer.setSize(window.innerWidth, window.innerHeight, false);
    slowFrames = 0;
  }
}
function render() {
  const W = window.innerWidth,
    H = window.innerHeight;
  stage.renderer.setScissorTest(false);
  stage.renderer.setViewport(0, 0, W, H);
  stage.renderer.clear(true, true, true);
  stage.renderer.setScissorTest(true);
  const R = panelRects();
  const pr = stage.renderer.getPixelRatio();
  for (const side of ["A", "B"]) {
    const r = R[side];
    if (r.width < 3 || r.height < 3) continue;
    if (side === "B" && el.app.classList.contains("single") && r.width < 20)
      continue;
    placeCamera(r.width / r.height);
    if (Game.treeA) Game.treeA.visible = side === "A";
    if (Game.treeB) Game.treeB.visible = side === "B";
    TU.uSunDirV.value
      .copy(Env.cur.sunDir)
      .transformDirection(stage.camera.matrixWorldInverse);
    const sc = (r.height * pr) / (2 * Math.tan((stage.camera.fov * DEG) / 2));
    Env.partU.uScale.value = sc;
    for (const B of Env.bursts) B.u.uScale.value = sc;
    const y = H - r.bottom;
    stage.renderer.setViewport(r.left, y, r.width, r.height);
    stage.renderer.setScissor(r.left, y, r.width, r.height);
    stage.renderer.render(stage.scene, stage.camera);
    if (side === "A" && Game.captureThumb) captureThumb(r, pr);
    updateMarks(side, r);
  }
}
function captureThumb(r, pr) {
  const entry = Game.captureThumb;
  Game.captureThumb = null;
  try {
    const tw = 168,
      th = 210,
      c = document.createElement("canvas");
    c.width = tw;
    c.height = th;
    const g = c.getContext("2d");
    let sw = r.width * pr,
      sh = r.height * pr;
    const want = tw / th;
    let sx = r.left * pr,
      sy = r.top * pr;
    if (sw / sh > want) {
      const nw = sh * want;
      sx += (sw - nw) / 2;
      sw = nw;
    } else {
      const nh = sw / want;
      sy += (sh - nh) / 2;
      sh = nh;
    }
    g.drawImage(stage.renderer.domElement, sx, sy, sw, sh, 0, 0, tw, th);
    entry.thumb = c.toDataURL("image/jpeg", 0.74);
    persist();
  } catch (e) {
    /* thumbnails are optional */
  }
}
