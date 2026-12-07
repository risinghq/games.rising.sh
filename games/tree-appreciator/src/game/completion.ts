import "./completion.css";
import * as THREE from "three";
import { Env } from "../environment/index.js";
import { Sound } from "../sound/index.js";
import { V3 } from "../util.js";
import { showCard } from "./card.js";
import { addScore } from "./hud.js";
import { recordLevel } from "./account.js";
import type { HerbEntry } from "./save.js";
import { Game, persist } from "./state.js";
import { gust } from "./trees.js";

/* ---------------- completion ---------------- */
const HERBARIUM_LIMIT = 60;
const THUMBNAILS_KEPT = 30;
const RECENT_KINDS = 12;

function leavesEarned(): number {
  if (Game.hintsUsed === 0 && Game.misses <= 2) return 3;
  if (Game.hintsUsed <= 1 && Game.misses <= 6) return 2;
  return 1;
}

function celebrate(): void {
  const T = Game.level!.A;
  for (let i = 0; i < 26; i++) {
    const leaf = T.leaves.length
      ? T.leaves[Math.floor(Math.random() * T.leaves.length)]!.p
      : new V3(0, T.H * 0.6, 0);
    Env.emit("sparkle", leaf, {
      count: 1,
      speed: 1.2,
      size: 0.5,
      life: 1.8,
      grav: 0.2,
      colors: [new THREE.Color(1, 0.95, 0.75), new THREE.Color(1, 1, 1)],
    });
  }
}

function herbariumEntry(leaves: number, secs: number): HerbEntry {
  const L = Game.level!;
  return {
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
}

function record(leaves: number, secs: number): HerbEntry {
  const L = Game.level!,
    save = Game.save;
  save.level = L.no + 1;
  save.recent = L.diffs
    .map((d) => d.kind)
    .concat(save.recent.slice(0, 7))
    .slice(0, RECENT_KINDS);
  save.hints = Math.min(5, save.hints + 1);
  save.played++;
  save.best = Math.max(save.best, save.score);
  const entry = herbariumEntry(leaves, secs);
  save.herb.push(entry);
  if (save.herb.length > HERBARIUM_LIMIT) save.herb.shift();
  save.herb.forEach((h, i, all) => {
    if (i < all.length - THUMBNAILS_KEPT) h.thumb = null;
  });
  return entry;
}

export function completeLevel(): void {
  Game.mode = "done";
  const L = Game.level!,
    secs = Game.time - Game.startT,
    leaves = leavesEarned();
  addScore(leaves * 100);
  Sound.complete();
  gust(0.32);
  celebrate();
  Game.pendingThumb = record(leaves, secs);
  persist();
  recordLevel(L.no, secs);
  Game.cardData = { L, secs, leaves };
  setTimeout(() => {
    if (Game.level === L && Game.mode === "done") showCard();
  }, 1400);
}
