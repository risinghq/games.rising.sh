import { store } from "../util.js";

/* ============================================================
   Game: the state every part of the game reads and writes
   ============================================================ */
export const $ = (id: string) => document.getElementById(id);
export const SAVE_KEY = "tree-appreciator:v1";
export const LETTERS = "abcdefghijk";
export const QUIZ_EVERY = 3;
export const SVGNS = "http://www.w3.org/2000/svg";
export const REDUCED =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The WebGL renderer, scene and camera, created once by boot(). */
export const stage = {
  renderer: null,
  scene: null,
  camera: null,
  pixelRatio: 1,
};
export const Game = {
  save: newSave(),
  level: null,
  mode: "boot",
  layout: "landscape",
  time: 0,
  treeA: null,
  treeB: null,
  decorA: [],
  decorB: [],
  found: 0,
  misses: 0,
  hintsUsed: 0,
  levelScore: 0,
  startT: 0,
  lastFindT: 0,
  combo: 0,
  missTimes: [],
  blockedUntil: 0,
  lastInput: 0,
  nudged: false,
  frame: { H: 9, halfW: 4 },
  grow: null,
  gustT: -99,
  gustS: 0,
  hint: null,
  quiz: null,
  pointerType: "mouse",
  captureThumb: null,
};
export const view = {
  az: 0,
  el: 0.075,
  zoom: 1,
  px: 0,
  py: 0,
  taz: 0,
  tel: 0.075,
  tzoom: 1,
  tpx: 0,
  tpy: 0,
};
export const el = {};

export interface HerbEntry {
  thumb: string | null;
  [field: string]: unknown;
}

export interface Save {
  v: 1;
  runSeed: number;
  level: number;
  score: number;
  best: number;
  hints: number;
  guide: Record<string, number>;
  herb: HerbEntry[];
  muted: boolean;
  played: number;
  quizzes: Record<number, 1>;
}

export function newSave(): Save {
  return {
    v: 1,
    runSeed: (Math.random() * 1e9) >>> 0,
    level: 1,
    score: 0,
    best: 0,
    hints: 3,
    guide: {},
    herb: [],
    muted: false,
    played: 0,
    quizzes: {},
  };
}
export function persist() {
  if (store.set(SAVE_KEY, Game.save)) return;
  // out of room: drop the oldest thumbnails and try again
  for (const h of Game.save.herb) {
    if (h.thumb) {
      h.thumb = null;
      if (store.set(SAVE_KEY, Game.save)) return;
    }
  }
}
