import { clamp, rnd } from "../core/shared.js";
import { LAMPS, SITES, STONESETS } from "../reg_b/region-types-paths.js";
import { UG, UGP } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import { UI } from "../ui/compose.js";
import { G, q, qSet, saveGame } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import { COMBAT } from "../combat/enemy-core/state_stats.js";
import { killEnemy, spawnEnemy } from "../combat/enemy-core/enemy_lifecycle.js";
import type { StoryCharacter } from "../story/types-and-helpers.js";
import { BR, EL, N, fireLit } from "../story/types-and-helpers.js";
import type { StoryEnemy } from "../world/shared-types-helpers.js";
import { STORY } from "../world/shared-types-helpers.js";
import { updateHats } from "../world/collectibles.js";
import { updateFenWisps } from "../world/fen-wisps.js";
import { updateSlab } from "../world/barrow.js";
import { updateHart } from "../world/hart.js";
import { STATE } from "./shared.js";
import { sceneAlarm, sceneLit } from "./act_one/arrival.js";
import { sceneWaveDone } from "./north_watch.js";
import {
  sceneAda,
  sceneConfession,
  sceneWispLearned,
} from "./act_two/index.js";
import { sceneHollow } from "./act_three.js";
import { askField } from "../finale/midnight-field/ask_field.js";
import { finaleUpdate } from "../finale/midnight-battle.js";
import { updateHartDissolve } from "../finale/hart-dissolve.js";

// ---- per frame ---------------------------------------------------------------------------------------------------------------------
export function storyUpdate(dt: number, t: number): void {
  if (!G.started) return;
  G.stats.play += dt;
  updateFenWisps(dt, t);
  updateHats(t);
  updateSlab(dt);
  updateHart(dt, t);
  updateHartDissolve(dt);
  finaleUpdate(dt);
  if (SITES.barrowCurtain) {
    const d = Math.hypot(
      player.x - SITES.barrowDoor.x,
      player.z - SITES.barrowDoor.z,
    );
    const o = G.flags.slabOpen
      ? clamp(1 - UG.k * 1.6, 0, 1) * (d < 6 ? 1 : 1)
      : 1;
    SITES.barrowCurtain.material.opacity = o;
    SITES.barrowCurtain.visible = o > 0.01 && !UG.surfHidden;
  }
  if (STORY.toad)
    STORY.toad.visible =
      !UG.surfHidden && (STORY.toad.userData.home ? true : q("toad") < 1);
  if (STORY.cocoon) {
    STORY.cocoon.visible = q("main") < 14 && !UG.surfHidden;
    STORY.cocoon.material.uniforms.uT.value = t;
  }
  if (STORY.slab && STORY.slab.mesh)
    STORY.slab.mesh.visible =
      !UG.surfHidden &&
      (!STORY.slab.open ||
        (STORY.slab.t !== null && STORY.slab.t !== undefined));
  if (STORY.hart && STORY.hart.g.visible && UG.surfHidden)
    STORY.hart.g.visible = false;
  for (const st of STONESETS)
    if (st.meshes)
      for (const mm of st.meshes) mm.visible = !!st.up && !UG.surfHidden;
  for (const l of LAMPS) if (l.glow) l.glow.visible = !!l.lit && !UG.surfHidden;
  UI.trackT = (UI.trackT || 0) - dt;
  if (UI.trackT <= 0) {
    UI.trackT = 1.5;
    UI.updateTracker();
  }
  STORY.saveT += dt;
  if (STORY.saveT > 15 && !SCENE.active && !COMBAT.down) {
    STORY.saveT = 0;
    saveGame(true);
  }
  if (SCENE.active || DLG.active || UI.paused) return;
  const m: number = q("main");
  // triggers
  if (m === 0) {
    const th = N("thom");
    if (th && Math.hypot(player.x - th.x, player.z - th.z) < 6.5) sceneAlarm();
  }
  // what the story waits for may already have happened: a fire lit early, or a page closed halfway through a scene
  if (m === 2 && G.spells.mend) {
    sceneLit();
    return;
  }
  if (
    m === 8 &&
    UG.zone === "crypt" &&
    fireLit("ada") &&
    UGP.adaTomb &&
    Math.hypot(player.x - UGP.adaTomb.x, player.z - UGP.adaTomb.z) < 6.5
  ) {
    sceneAda();
    return;
  }
  if (m === 11 && G.spells.wisp) {
    sceneWispLearned();
    return;
  }
  if (
    q("watch") === 2 &&
    ["heath", "meadow", "gloamridge", "westridge"].every((b) =>
      fireLit("bc_" + b),
    )
  )
    qSet("watch", 3);
  if (
    m === 9 &&
    !UG.zone &&
    Math.hypot(player.x - SITES.barrowDoor.x, player.z - SITES.barrowDoor.z) <
      14
  )
    sceneConfession();
  if (
    m === 12 &&
    Math.hypot(player.x - SITES.hollow.x, player.z - SITES.hollow.z) < 21
  )
    sceneHollow();
  // the village on the Long Field is free to mingle with; the night ends at the bonfire, where Thom waits
  if (
    m === 14 &&
    Math.hypot(player.x - SITES.bonfire.x, player.z - SITES.bonfire.z) < 2.5 &&
    t - STORY.lastFieldAsk > 6
  )
    askField();
  // the watch wave
  const W = STATE.wave;
  if (W && q("watch") === 1) {
    W.t += dt;
    const bursts = [0.5, 7, 14];
    for (let k = 0; k < bursts.length; k++)
      if (W.t > bursts[k] && W.spawned <= k * 3 && W.spawned < W.n) {
        const n = k === 2 ? 2 : 3;
        for (let i = 0; i < n; i++) {
          const e: StoryEnemy = spawnEnemy(
            k === 2 && i === 0 ? "shade" : "gloamling",
            W.x + rnd(-5, 5),
            W.z + rnd(-3, 3),
            { zone: W.zone },
          );
          e.fade = 0.2;
          W.list.push(e);
          W.spawned++;
        }
      }
    if (W.spawned >= W.n && W.list.every((e) => !e.alive)) {
      STATE.wave = null;
      sceneWaveDone();
    }
    if (Math.hypot(player.x - SITES.watch.x, player.z - SITES.watch.z) > 60) {
      for (const e of W.list) if (e.alive) killEnemy(e, true);
      STATE.wave = null;
      qSet("watch", 0, { quiet: true });
      UI.toast(
        "The watch",
        "You left Rook to it. He’ll want your help again.",
        "info",
      );
    }
  }
  // gentle nudges for the stuck
  STORY.hintT += dt;
  if (STORY.hintT > 90 && !UI.modalOpen()) {
    STORY.hintT = 0;
    storyHint();
  }
}
function storyHint(): void {
  const m: number = q("main");
  const h: [StoryCharacter, string] | null =
    m === 2
      ? [EL(), "Hold the lantern to the cauldron fire. F, by the fire."]
      : m === 3
        ? [
            BR(),
            "Down the stairs in the tower. Candles. Let’s get it over with.",
          ]
        : m === 5 && !G.spells.flare
          ? [BR(), "The forge. East side of the square. Draw from it."]
          : m === 7 && !G.spells.reveal
            ? [
                EL(),
                "We need candle-light to read that altar. The chapel’s candles are old enough.",
              ]
            : m === 11
              ? [EL(), "Stand still by a wisp. Let it come to you."]
              : null;
  if (h) UI.bubble(h[0], h[1], 4.5);
}
