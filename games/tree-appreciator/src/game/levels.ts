import * as THREE from "three";
import { makeLevel } from "../differences/level.js";
import { Env } from "../environment/index.js";
import { leafPaletteFor } from "../geometry/leaves.js";
import { TU } from "../geometry/uniforms.js";
import { Sound } from "../sound/index.js";
import type { Tree } from "../types.js";
import { V3, lin } from "../util.js";
import { resetView } from "./camera.js";
import { hideCard } from "./card.js";
import {
  hideCoach,
  renderHints,
  renderProgress,
  renderScore,
  renderSpecimen,
  showCoach,
} from "./hud.js";
import { clearMarks } from "./marks.js";
import { startQuiz } from "./quiz/index.js";
import { Game, QUIZ_EVERY, persist, type Mode } from "./state.js";
import {
  gust,
  installTrees,
  removeTrees,
  setGrowTween,
  setSceneColors,
} from "./trees.js";

/* ---------------- levels ---------------- */
export interface StartOptions {
  /** The mode to grow the trees in; the title screen grows them behind itself. */
  mode?: Mode;
  /** Grow faster. */
  fast?: boolean;
  /** Skip the fade to the level's mood. */
  instantMood?: boolean;
}

export function startLevel(no: number, opts: StartOptions = {}): void {
  const L = makeLevel(no, Game.save.runSeed, Game.save.guide, Game.save.recent);
  Game.level = L;
  Game.quiz = null;
  Game.frame = { H: L.A.H, halfW: L.A.halfW, cx: L.A.cx, cz: L.A.cz };
  installTrees(L.A, L.B, L.decoA, L.decoB);
  TU.uTreeH.value = L.A.H;
  setEnvironment(L, !!opts.instantMood);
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
  Game.mode = opts.mode ?? "growing";
  setGrowTween(1, opts.fast ? 1.8 : 3.4, () => {
    if (Game.mode === "growing") beginPlay();
  });
  if (Game.mode !== "title") Sound.grow();
}

function setEnvironment(L: NonNullable<typeof Game.level>, instant: boolean) {
  Env.setMood(L.mood, L.season, instant);
  const clear = L.diffs
    .filter((d) => d.anchor.y < 0.9)
    .map((d) => ({ x: d.anchor.x, z: d.anchor.z, r: d.radius + 0.4 }));
  Env.fitToTree(L.A, L.seed, clear, L.mood);
  if (L.season === "autumn") Env.setLeafColors(leafPaletteFor(L.A));
  if (L.A.bloom && L.season === "spring") {
    const jacaranda = L.A.bloom.tex === "jacaranda";
    Env.setBlossomPetals(
      jacaranda ? "#a58ae6" : "#f7c3d2",
      jacaranda ? "#c9b6f2" : "#fff1f5",
    );
  }
}

export function beginPlay(): void {
  Game.mode = "play";
  Game.startT = Game.time;
  Game.lastFindT = Game.time;
  Game.lastInput = Game.time;
  if (Game.level?.no === 1 && !Game.save.played) showCoach();
}

/** A gust strips leaves from `T`, then the trees sink and `cb` runs. */
export function transitionTo(cb: () => void, fromTree?: Tree): void {
  Game.mode = "transition";
  hideCoach();
  clearMarks();
  const T = fromTree ?? Game.level?.A;
  if (T) blowLeaves(T);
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

function blowLeaves(T: Tree): void {
  const live = T.leaves.filter((l) => !l.gone);
  if (!live.length) return;
  const pal = leafPaletteFor(T).map((h) => lin(h));
  const W = TU.uWindDir.value,
    n = Math.min(110, live.length);
  const bloom = !!(T.bloom && T.bloom.share > 0.5);
  for (let i = 0; i < n; i++) {
    const l = live[Math.floor(Math.random() * live.length)]!;
    Env.emit(bloom ? "petal" : "leaf", l.p, {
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

export function nextPair(): void {
  hideCard();
  const L = Game.level;
  if (L && L.no % QUIZ_EVERY === 0 && !Game.save.quizzes[L.no]) {
    Game.save.quizzes[L.no] = 1;
    persist();
    transitionTo(() => startQuiz());
  } else transitionTo(() => startLevel(Game.save.level));
}
