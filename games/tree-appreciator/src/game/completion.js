import * as THREE from "three";
import { Env } from "../environment/index.js";
import { showCard } from "./card.js";
import { addScore } from "./hud.js";
import { Game, persist } from "./state.js";
import { gust } from "./trees.js";
import { Sound } from "../sound/index.js";
import { V3 } from "../util.js";

/* ---------------- completion ---------------- */
export function completeLevel() {
  Game.mode = "done";
  const L = Game.level,
    secs = Game.time - Game.startT;
  const leaves =
    Game.hintsUsed === 0 && Game.misses <= 2
      ? 3
      : Game.hintsUsed <= 1 && Game.misses <= 6
        ? 2
        : 1;
  addScore(leaves * 100);
  Sound.complete();
  gust(0.32);
  const T = L.A;
  for (let i = 0; i < 26; i++) {
    const l = T.leaves.length
      ? T.leaves[Math.floor(Math.random() * T.leaves.length)].p
      : new V3(0, T.H * 0.6, 0);
    Env.emit("sparkle", l, {
      count: 1,
      speed: 1.2,
      size: 0.5,
      life: 1.8,
      grav: 0.2,
      colors: [new THREE.Color(1, 0.95, 0.75), new THREE.Color(1, 1, 1)],
    });
  }
  Game.save.level = L.no + 1;
  Game.save.recent = L.diffs
    .map((d) => d.kind)
    .concat((Game.save.recent || []).slice(0, 7))
    .slice(0, 12);
  Game.save.hints = Math.min(5, Game.save.hints + 1);
  Game.save.played = (Game.save.played || 0) + 1;
  Game.save.best = Math.max(Game.save.best || 0, Game.save.score);
  const entry = {
    no: L.no,
    latin: L.names.latin,
    cv: L.names.cultivar,
    common: L.names.common,
    mood: L.names.label,
    date: new Date().toISOString(),
    n: L.diffs.length,
    misses: Game.misses,
    hints: Game.hintsUsed,
    leaves,
    secs: Math.round(secs),
    pts: Game.levelScore,
    thumb: null,
  };
  Game.save.herb.push(entry);
  if (Game.save.herb.length > 60) Game.save.herb.shift();
  Game.save.herb.forEach((h, i, arr) => {
    if (i < arr.length - 30) h.thumb = null;
  });
  Game.pendingThumb = entry;
  persist();
  Game.cardData = { L, secs, leaves };
  setTimeout(() => {
    if (Game.level === L && Game.mode === "done") showCard();
  }, 1400);
}
