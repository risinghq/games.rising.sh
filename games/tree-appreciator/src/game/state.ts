import * as THREE from "three";
import type { Diff, Level, Side } from "../differences/types.js";
import { store } from "../util.js";
import { el } from "./dom.js";
import type { QuizRound } from "./quiz/questions.js";

/* ============================================================
   Game: the state every part of the game reads and writes
   ============================================================ */
export const SAVE_KEY = "tree-appreciator:v1";
export const LETTERS = "abcdefghijk";
export const QUIZ_EVERY = 3;
export const SVGNS = "http://www.w3.org/2000/svg";
export const REDUCED =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The WebGL renderer is made by boot(), which may find none. */
export const stage = {
  renderer: null as THREE.WebGLRenderer | null,
  scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(34, 1, 0.1, 1500),
  pixelRatio: 1,
};

export function requireRenderer(): THREE.WebGLRenderer {
  if (!stage.renderer) throw new Error("the renderer has not been created");
  return stage.renderer;
}

export type Mode =
  | "boot"
  | "title"
  | "growing"
  | "play"
  | "done"
  | "card"
  | "admire"
  | "transition"
  | "quiz-grow"
  | "quiz-ask"
  | "quiz-reveal"
  | "quiz-out";

export type Layout = "portrait" | "landscape";

/** The trees' growth easing towards a target; `onDone` runs once it lands. */
export interface GrowTween {
  from: number;
  to: number;
  t: number;
  dur: number;
  ease: (k: number) => number;
  onDone?: () => void;
}

/** The ring that points at a difference after a hint. */
export interface Hint {
  d: Diff;
  until: number;
  c: THREE.Vector3;
  r: number;
}

/** What the camera frames: the trees' height and half-width, and their centre. */
export interface Frame {
  H: number;
  halfW: number;
  cx: number;
  cz: number;
}

export interface CardData {
  L: Level;
  secs: number;
  leaves: number;
}

export interface HerbEntry {
  no: number;
  latin: string;
  cv: string;
  common: string;
  mood: string;
  date: string;
  n: number;
  misses: number;
  hints: number;
  leaves: number;
  secs: number;
  pts: number;
  thumb: string | null;
}

export interface Save {
  v: 1;
  runSeed: number;
  level: number;
  score: number;
  best: number;
  hints: number;
  guide: Record<string, number>;
  /** Kinds of the latest levels, so the next level varies them. */
  recent: string[];
  herb: HerbEntry[];
  muted: boolean;
  played: number;
  quizzes: Record<number, 1>;
}

export interface GameState {
  save: Save;
  level: Level | null;
  mode: Mode;
  layout: Layout;
  time: number;
  paused: boolean;
  treeA: THREE.Group | null;
  treeB: THREE.Group | null;
  decorA: THREE.Group[];
  decorB: THREE.Group[];
  found: number;
  misses: number;
  hintsUsed: number;
  levelScore: number;
  startT: number;
  lastFindT: number;
  combo: number;
  missTimes: number[];
  blockedUntil: number;
  lastInput: number;
  nudged: boolean;
  frame: Frame;
  grow: GrowTween | null;
  gustT: number;
  gustS: number;
  hint: Hint | null;
  quiz: QuizRound | null;
  pointerType: string;
  cardData: CardData | null;
  /** The herbarium entry that wants a thumbnail from the next frame. */
  captureThumb: HerbEntry | null;
  /** The entry for the pair just finished, waiting for its card. */
  pendingThumb: HerbEntry | null;
  /** The element focused before a modal opened. */
  modalPrev: Element | null;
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
    recent: [],
    herb: [],
    muted: false,
    played: 0,
    quizzes: {},
  };
}

export const Game: GameState = {
  save: newSave(),
  level: null,
  mode: "boot",
  layout: "landscape",
  time: 0,
  paused: false,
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
  frame: { H: 9, halfW: 4, cx: 0, cz: 0 },
  grow: null,
  gustT: -99,
  gustS: 0,
  hint: null,
  quiz: null,
  pointerType: "mouse",
  cardData: null,
  captureThumb: null,
  pendingThumb: null,
  modalPrev: null,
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

/** The panel that shows one of the two trees. */
export function panelOf(side: Side): HTMLElement {
  return side === "A" ? el.pA : el.pB;
}

export function persist(): void {
  if (store.set(SAVE_KEY, Game.save)) return;
  // out of room: drop the oldest thumbnails and try again
  for (const h of Game.save.herb) {
    if (h.thumb) {
      h.thumb = null;
      if (store.set(SAVE_KEY, Game.save)) return;
    }
  }
}

export function loadSave(): Save {
  const saved = store.get<Partial<Save> | null>(SAVE_KEY, null);
  return saved && saved.v === 1 ? Object.assign(newSave(), saved) : newSave();
}
