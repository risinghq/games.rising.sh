import { clamp, rnd } from "../core/shared.js";
import { LAMPS, SITES, STONESETS } from "../regions/region-types-paths.js";
import { UG, UGP } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import { UI } from "../ui/compose.js";
import { G, q, qSet, saveGame } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { killEnemy, spawnEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import type { StoryCharacter } from "../story/types-and-helpers.js";
import { BR, EL, N, fireLit } from "../story/types-and-helpers.js";
import type { StoryEnemy } from "../world/shared-types-helpers.js";
import { STORY } from "../world/shared-types-helpers.js";
import { updateHats } from "../world/collectibles.js";
import { updateFenWisps } from "../world/fen-wisps.js";
import { updateSlab } from "../world/barrow.js";
import { updateHart } from "../world/hart.js";
import { STATE } from "./shared.js";
import { sceneAlarm, sceneLit } from "./act-one/arrival.js";
import { sceneWaveDone } from "./north-watch.js";
import {
  sceneAda,
  sceneConfession,
  sceneWispLearned,
} from "./act-two/index.js";
import { sceneHollow } from "./act-three.js";
import { askField } from "../finale/midnight-field/ask-field.js";
import { finaleUpdate } from "../finale/midnight-battle.js";
import { updateHartDissolve } from "../finale/hart-dissolve.js";

// ---- per frame ---------------------------------------------------------------------------------------------------------------------
function near(p: { x: number; z: number }, r: number): boolean {
  return Math.hypot(player.x - p.x, player.z - p.z) < r;
}

/** Scene objects shown or hidden by where the player is and how far the story has gone. */
function syncStoryVisibility(t: number): void {
  if (SITES.barrowCurtain) {
    const o = G.flags.slabOpen ? clamp(1 - UG.k * 1.6, 0, 1) : 1;
    SITES.barrowCurtain.material.opacity = o;
    SITES.barrowCurtain.visible = o > 0.01 && !UG.surfHidden;
  }
  if (STORY.toad)
    STORY.toad.visible =
      !UG.surfHidden && (STORY.toad.userData.home ? true : q("toad") < 1);
  if (STORY.cocoon) {
    STORY.cocoon.visible = q("main") < 14 && !UG.surfHidden;
    STORY.cocoon.material.uniforms.uT!.value = t;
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
}

function tickTracker(dt: number): void {
  UI.trackT = (UI.trackT || 0) - dt;
  if (UI.trackT > 0) return;
  UI.trackT = 1.5;
  UI.updateTracker();
}

function tickAutosave(dt: number): void {
  STORY.saveT += dt;
  if (STORY.saveT <= 15 || SCENE.active || COMBAT.down) return;
  STORY.saveT = 0;
  saveGame(true);
}

/** A trigger runs a scene when the story and the player's place agree. Returning true ends the frame's triggers. */
type Trigger = (m: number, t: number) => boolean | void;

const BEACONS = ["heath", "meadow", "gloamridge", "westridge"];

// what the story waits for may already have happened: a fire lit early, or a page closed halfway through a scene
const TRIGGERS: Trigger[] = [
  (m) => {
    const th = N("thom");
    if (m === 0 && th && near(th, 6.5)) sceneAlarm();
  },
  (m) => {
    if (m !== 2 || !G.spells.mend) return;
    sceneLit();
    return true;
  },
  (m) => {
    if (
      m !== 8 ||
      UG.zone !== "crypt" ||
      !fireLit("ada") ||
      !UGP.adaTomb ||
      !near(UGP.adaTomb, 6.5)
    )
      return;
    sceneAda();
    return true;
  },
  (m) => {
    if (m !== 11 || !G.spells.wisp) return;
    sceneWispLearned();
    return true;
  },
  () => {
    if (q("watch") === 2 && BEACONS.every((b) => fireLit("bc_" + b)))
      qSet("watch", 3);
  },
  (m) => {
    if (m === 9 && !UG.zone && near(SITES.barrowDoor, 14)) sceneConfession();
  },
  (m) => {
    if (m === 12 && near(SITES.hollow, 21)) sceneHollow();
  },
  // the village on the Long Field is free to mingle with; the night ends at the bonfire, where Thom waits
  (m, t) => {
    if (m === 14 && near(SITES.bonfire, 2.5) && t - STORY.lastFieldAsk > 6)
      askField();
  },
];

/** Runs the triggers in order; returns true when one ended the frame. */
function runTriggers(t: number): boolean {
  const m: number = q("main");
  return TRIGGERS.some((trigger) => trigger(m, t) === true);
}

const WAVE_BURSTS = [0.5, 7, 14];

function spawnWaveBurst(W: NonNullable<typeof STATE.wave>, k: number): void {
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

function abandonWave(W: NonNullable<typeof STATE.wave>): void {
  for (const e of W.list) if (e.alive) killEnemy(e, true);
  STATE.wave = null;
  qSet("watch", 0, { quiet: true });
  UI.toast(
    "The watch",
    "You left Rook to it. He’ll want your help again.",
    "info",
  );
}

function tickWatchWave(dt: number): void {
  const W = STATE.wave;
  if (!W || q("watch") !== 1) return;
  W.t += dt;
  for (let k = 0; k < WAVE_BURSTS.length; k++)
    if (W.t > WAVE_BURSTS[k]! && W.spawned <= k * 3 && W.spawned < W.n)
      spawnWaveBurst(W, k);
  if (W.spawned >= W.n && W.list.every((e) => !e.alive)) {
    STATE.wave = null;
    sceneWaveDone();
  }
  if (!near(SITES.watch, 60)) abandonWave(W);
}

/** Gentle nudges for the stuck. */
function tickHints(dt: number): void {
  STORY.hintT += dt;
  if (STORY.hintT <= 90 || UI.modalOpen()) return;
  STORY.hintT = 0;
  storyHint();
}

export function storyUpdate(dt: number, t: number): void {
  if (!G.started) return;
  G.stats.play += dt;
  updateFenWisps(dt, t);
  updateHats(t);
  updateSlab(dt);
  updateHart(dt, t);
  updateHartDissolve(dt);
  finaleUpdate(dt);
  syncStoryVisibility(t);
  tickTracker(dt);
  tickAutosave(dt);
  if (SCENE.active || DLG.active || UI.paused) return;
  if (runTriggers(t)) return;
  tickWatchWave(dt);
  tickHints(dt);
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
