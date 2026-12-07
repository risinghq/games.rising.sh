import "./title.css";
import * as THREE from "three";
import { makeLevel } from "../differences/level.js";
import { Env } from "../environment/index.js";
import { TU } from "../geometry/uniforms.js";
import { Sound } from "../sound/index.js";
import { fmtInt, pad3 } from "../util.js";
import { computeLayout, panelRects, project, titleFraming } from "./camera.js";
import { completeLevel } from "./completion.js";
import { el } from "./dom.js";
import { setSoundIcon } from "./guide.js";
import {
  renderHints,
  renderScore,
  showCoach,
  toast,
  toastPlain,
} from "./hud.js";
import { bindButtons } from "./input/buttons.js";
import { bindKeyboard } from "./input/keyboard.js";
import { bindPointer } from "./input/pointer.js";
import { startLevel } from "./levels.js";
import { nextPair } from "./pairing.js";
import { loop } from "./loop.js";
import { joinAccount } from "./account.js";
import { addMark } from "./marks.js";
import { notice, tap, useHint } from "./noticing.js";
import { quizAnswer, startQuiz } from "./quiz/index.js";
import { beginGame } from "./session.js";
import { Game, LETTERS, loadSave, stage, view } from "./state.js";

/* The handle that browser smoke scripts drive the game through. */
declare global {
  interface Window {
    __ta: object;
  }
}

/** Makes the renderer, or returns false when the browser offers no WebGL. */
function createRenderer(): boolean {
  try {
    stage.renderer = new THREE.WebGLRenderer({
      canvas: el.gl,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    stage.renderer = null;
  }
  const renderer = stage.renderer;
  if (!renderer?.getContext()) return false;
  stage.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(stage.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  return true;
}

function showTitle(): void {
  Game.mode = "title";
  titleFraming();
  view.px = view.tpx;
  view.py = view.tpy;
  view.zoom = view.tzoom;
  startLevel(Game.save.level, { mode: "title", instantMood: true });
  const continuing = Game.save.level > 1;
  el.begin.textContent = continuing
    ? `Continue with No. ${pad3(Game.save.level)}`
    : "Begin";
  el.begin.disabled = false;
  el.newWalk.hidden = !continuing;
  if (Game.save.best > 0 || Game.save.herb.length) {
    el.titleBest.hidden = false;
    el.titleBest.textContent = `${Game.save.herb.length} pairs pressed · appreciation ${fmtInt(Game.save.score)}`;
  }
}

export function boot(): void {
  bindButtons();
  if (!createRenderer()) {
    el.fallback.hidden = false;
    el.title.hidden = true;
    return;
  }
  Env.init(stage.scene, stage.renderer!);
  Game.save = loadSave();
  Sound.muted = !!Game.save.muted;
  setSoundIcon();
  computeLayout();
  bindPointer();
  bindKeyboard();
  renderScore();
  renderHints();
  showTitle();
  void joinAccount().then(() => {
    Sound.muted = !!Game.save.muted;
    setSoundIcon();
    renderScore();
    renderHints();
  });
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
