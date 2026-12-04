import * as THREE from "three";
import { makeLevel } from "../differences/level.js";
import { Env, PARTICLE_MODES } from "../environment.js";
import { resetView } from "./camera.js";
import { hideCard } from "./card.js";
import {
  clearMarks,
  hideCoach,
  renderHints,
  renderProgress,
  renderScore,
  renderSpecimen,
  showCoach,
} from "./hud.js";
import { startQuiz } from "./quiz.js";
import { Game, QUIZ_EVERY, persist } from "./state.js";
import {
  gust,
  installTrees,
  removeTrees,
  setGrowTween,
  setSceneColors,
} from "./trees.js";
import { leafPaletteFor } from "../geometry/leaves.js";
import { TU } from "../geometry/uniforms.js";
import { Sound } from "../sound.js";
import { V3, lin } from "../util.js";

/* ---------------- levels ---------------- */
export function startLevel(no, opts = {}) {
  const L = makeLevel(
    no,
    Game.save.runSeed,
    Game.save.guide,
    Game.save.recent || [],
  );
  Game.level = L;
  Game.quiz = null;
  Game.frame = { H: L.A.H, halfW: L.A.halfW, cx: L.A.cx, cz: L.A.cz };
  installTrees(L.A, L.B, L.decoA, L.decoB);
  TU.uTreeH.value = L.A.H;
  Env.setMood(L.mood, L.season, !!opts.instantMood);
  const clear = L.diffs
    .filter((d) => d.anchor.y < 0.9)
    .map((d) => ({ x: d.anchor.x, z: d.anchor.z, r: d.radius + 0.4 }));
  Env.fitToTree(L.A, L.seed, clear, L.mood);
  if (L.season === "autumn") Env.setLeafParticleColors(leafPaletteFor(L.A));
  if (L.A.bloom && L.season === "spring") {
    PARTICLE_MODES.petals.a =
      L.A.bloom.tex === "jacaranda" ? "#a58ae6" : "#f7c3d2";
    PARTICLE_MODES.petals.b =
      L.A.bloom.tex === "jacaranda" ? "#c9b6f2" : "#fff1f5";
    Env.setPetals(true);
    if (Env.partName === "petals") Env.applyParticles("petals");
  }
  setSceneColors(L.mood, L.season);
  Sound.setScene(L.mood);
  Game.found = 0;
  Game.misses = 0;
  Game.hintsUsed = 0;
  Game.levelScore = 0;
  Game.combo = 0;
  Game.missTimes = [];
  Game.hint = null;
  Game.nudged = false;
  clearMarks();
  renderSpecimen();
  renderProgress();
  renderHints();
  renderScore();
  TU.uGrow.value = 0;
  Game.mode = opts.mode || "growing";
  setGrowTween(1, opts.fast ? 1.8 : 3.4, () => {
    if (Game.mode === "growing") beginPlay();
  });
  if (Game.mode !== "title") Sound.grow();
}
export function beginPlay() {
  Game.mode = "play";
  Game.startT = Game.time;
  Game.lastFindT = Game.time;
  Game.lastInput = Game.time;
  if (Game.level.no === 1 && !Game.save.played) showCoach();
}
export function transitionTo(cb, fromTree) {
  Game.mode = "transition";
  hideCoach();
  clearMarks();
  // a gust strips the leaves before the trees sink back into the ground
  const L = Game.level;
  const T = fromTree || (L ? L.A : null);
  if (T) {
    const live = T.leaves.filter((l) => !l.gone);
    const pal = leafPaletteFor(T).map((h) => lin(h));
    const W = TU.uWindDir.value,
      n = Math.min(110, live.length);
    const bloom = !!(T.bloom && T.bloom.share > 0.5);
    for (let i = 0; i < n; i++) {
      const l = live[Math.floor(Math.random() * live.length)];
      Env.emit(bloom ? 2 : 1, l.p, {
        count: 1,
        speed: 1.2,
        up: 0.4,
        vel: new V3(W.x * 3.6, 0.7, W.y * 3.6),
        life: 1.9,
        size: bloom ? 0.26 : 0.32,
        grav: -0.5,
        drag: 0.5,
        flutter: 3,
        colors: bloom
          ? [new THREE.Color(1, 0.86, 0.9), new THREE.Color(1, 1, 1)]
          : pal,
      });
    }
  }
  gust(0.55);
  Sound.whoosh(1.6, 0.14);
  resetView();
  setGrowTween(
    0,
    1.15,
    () => {
      removeTrees();
      cb();
    },
    (k) => k * k,
  );
}
export function nextPair() {
  hideCard();
  const L = Game.level;
  if (L && L.no % QUIZ_EVERY === 0 && !Game.save.quizzes[L.no]) {
    Game.save.quizzes[L.no] = 1;
    persist();
    transitionTo(() => startQuiz());
  } else transitionTo(() => startLevel(Game.save.level));
}
