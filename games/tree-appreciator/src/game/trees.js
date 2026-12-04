import { MOODS } from "../data.js";
import { Game, REDUCED, stage } from "./state.js";
import { buildTreeObject, disposeObject } from "../geometry/tree.js";
import { TU } from "../geometry/uniforms.js";
import { makeDecor } from "../decor/index.js";

/* ---------------- trees in the scene ---------------- */
export function removeTrees() {
  for (const t of [Game.treeA, Game.treeB])
    if (t) {
      stage.scene.remove(t);
      disposeObject(t);
    }
  Game.treeA = Game.treeB = null;
  Game.decorA = [];
  Game.decorB = [];
}
export function installTrees(TA, TB, decoA, decoB) {
  removeTrees();
  Game.treeA = buildTreeObject(TA);
  Game.treeB = buildTreeObject(TB);
  Game.decorA = decoA.map(makeDecor);
  Game.decorB = decoB.map(makeDecor);
  for (const d of Game.decorA) Game.treeA.add(d);
  for (const d of Game.decorB) Game.treeB.add(d);
  stage.scene.add(Game.treeA, Game.treeB);
}
export function setGrowTween(to, dur, onDone, ease) {
  Game.grow = {
    from: TU.uGrow.value,
    to,
    t: 0,
    dur: REDUCED ? Math.min(dur, 0.5) : dur,
    onDone,
    ease: ease || ((k) => k * k * (3 - 2 * k)),
  };
}
export function gust(s) {
  Game.gustT = Game.time;
  Game.gustS = s;
}
export function setSceneColors(mood, season) {
  const M = MOODS[mood];
  const ink =
    season === "autumn" ? "#2a5fd0" : season === "winter" ? "#c8323a" : M.ink;
  document.documentElement.style.setProperty("--frame", M.frame);
  document.documentElement.style.setProperty("--marker", ink);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", M.frame);
}
