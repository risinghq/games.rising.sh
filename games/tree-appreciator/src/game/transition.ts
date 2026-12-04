import * as THREE from "three";
import { Env } from "../environment/index.js";
import { leafPaletteFor } from "../geometry/leaves.js";
import { TU } from "../geometry/uniforms.js";
import { Sound } from "../sound/index.js";
import type { Tree } from "../types.js";
import { V3, lin } from "../util.js";
import { resetView } from "./camera.js";
import { hideCoach } from "./hud.js";
import { clearMarks } from "./marks.js";
import { Game } from "./state.js";
import { gust, removeTrees, setGrowTween } from "./trees.js";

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
