import * as THREE from "three";
import { Env } from "../environment.js";
import { TU } from "../geometry/uniforms.js";
import { makeLevel } from "../differences/level.js";
import { computeLayout, panelRects, project, titleFraming } from "./camera.js";
import { completeLevel } from "./completion.js";
import { setSoundIcon } from "./guide.js";
import {
  addMark,
  renderHints,
  renderScore,
  showCoach,
  toast,
  toastPlain,
} from "./hud.js";
import { beginGame, bindInput, bindUI } from "./input.js";
import { nextPair, startLevel } from "./levels.js";
import { loop } from "./loop.js";
import { notice, tap, useHint } from "./noticing.js";
import { quizAnswer, startQuiz } from "./quiz.js";
import {
  $,
  Game,
  LETTERS,
  SAVE_KEY,
  el,
  newSave,
  stage,
  view,
} from "./state.js";
import { Sound } from "../sound.js";
import { fmtInt, pad3, store } from "../util.js";

/* ============================================================
   Boot
   ============================================================ */
export function boot() {
  bindUI();
  try {
    stage.renderer = new THREE.WebGLRenderer({
      canvas: $("gl"),
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (e) {
    stage.renderer = null;
  }
  if (!stage.renderer || !stage.renderer.getContext()) {
    el.fallback.hidden = false;
    el.title.hidden = true;
    return;
  }
  stage.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  stage.renderer.setPixelRatio(stage.pixelRatio);
  stage.renderer.setSize(window.innerWidth, window.innerHeight, false);
  stage.renderer.outputEncoding = THREE.sRGBEncoding;
  stage.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.renderer.toneMappingExposure = 1.0;
  stage.renderer.shadowMap.enabled = true;
  stage.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.renderer.setClearColor(0x000000, 0);
  stage.scene = new THREE.Scene();
  stage.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1500);
  Env.init(stage.scene);
  Env.renderer = stage.renderer;

  const saved = store.get(SAVE_KEY, null);
  Game.save =
    saved && saved.v === 1 ? Object.assign(newSave(), saved) : newSave();
  Sound.muted = !!Game.save.muted;
  setSoundIcon();
  computeLayout();
  bindInput();
  renderScore();
  renderHints();

  Game.mode = "title";
  titleFraming();
  view.px = view.tpx;
  view.py = view.tpy;
  view.zoom = view.tzoom;
  startLevel(Game.save.level, { mode: "title", instantMood: true });
  const cont = Game.save.level > 1;
  el.begin.textContent = cont
    ? `Continue with No. ${pad3(Game.save.level)}`
    : "Begin";
  el.begin.disabled = false;
  el.newWalk.hidden = !cont;
  if (Game.save.best > 0 || Game.save.herb.length) {
    el.titleBest.hidden = false;
    el.titleBest.textContent = `${Game.save.herb.length} pairs pressed · appreciation ${fmtInt(Game.save.score)}`;
  }
  window.__ta = {
    Game,
    view,
    Env,
    TU,
    tap,
    notice,
    addMark,
    LETTERS,
    toast,
    toastPlain,
    showCoach,
    useHint,
    nextPair,
    startLevel,
    beginGame,
    completeLevel,
    startQuiz,
    quizAnswer,
    makeLevel,
    project,
    panelRects,
  };
  requestAnimationFrame(loop);
}
