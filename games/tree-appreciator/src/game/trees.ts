import type * as THREE from "three";
import { MOODS } from "../data/index.js";
import { makeDecor } from "../decor/index.js";
import type { Decor } from "../differences/types.js";
import { buildTreeObject, disposeObject } from "../geometry/tree.js";
import { TU } from "../geometry/uniforms.js";
import type { Season, Tree } from "../types.js";
import { Game, REDUCED, stage } from "./state.js";

/* ---------------- trees in the scene ---------------- */
export function removeTrees(): void {
  for (const t of [Game.treeA, Game.treeB])
    if (t) {
      stage.scene.remove(t);
      disposeObject(t);
    }
  Game.treeA = Game.treeB = null;
  Game.decorA = [];
  Game.decorB = [];
}

export function installTrees(
  TA: Tree,
  TB: Tree,
  decoA: readonly Decor[],
  decoB: readonly Decor[],
): void {
  removeTrees();
  const treeA: THREE.Group = buildTreeObject(TA),
    treeB: THREE.Group = buildTreeObject(TB);
  Game.treeA = treeA;
  Game.treeB = treeB;
  Game.decorA = decoA.map((d) => makeDecor(d));
  Game.decorB = decoB.map((d) => makeDecor(d));
  for (const d of Game.decorA) treeA.add(d);
  for (const d of Game.decorB) treeB.add(d);
  stage.scene.add(treeA, treeB);
}

const smoothstep = (k: number): number => k * (k * (3 - 2 * k));

export function setGrowTween(
  to: number,
  dur: number,
  onDone?: () => void,
  ease: (k: number) => number = smoothstep,
): void {
  Game.grow = {
    from: TU.uGrow.value,
    to,
    t: 0,
    dur: REDUCED ? Math.min(dur, 0.5) : dur,
    onDone,
    ease,
  };
}

export function gust(s: number): void {
  Game.gustT = Game.time;
  Game.gustS = s;
}

export function setSceneColors(mood: string, season: Season): void {
  const M = MOODS[mood]!;
  const ink =
    season === "autumn" ? "#2a5fd0" : season === "winter" ? "#c8323a" : M.ink;
  document.documentElement.style.setProperty("--frame", M.frame);
  document.documentElement.style.setProperty("--marker", ink);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", M.frame);
}
