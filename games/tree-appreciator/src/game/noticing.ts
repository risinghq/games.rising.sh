import * as THREE from "three";
import { KIND } from "../data/index.js";
import { sideWord } from "../differences/placement.js";
import type { Diff, Side } from "../differences/types.js";
import { Env } from "../environment/index.js";
import { leafPaletteFor } from "../geometry/leaves.js";
import { Sound } from "../sound/index.js";
import { TAU, V3, angDiff, clamp, lin } from "../util.js";
import { facing, project } from "./camera.js";
import { completeLevel } from "./completion.js";
import { el } from "./dom.js";
import {
  addScore,
  hideCoach,
  renderHints,
  renderProgress,
  toast,
  toastPlain,
} from "./hud.js";
import { nextPair } from "./pairing.js";
import { addMark, drawMiss } from "./marks.js";
import { quizAnswer } from "./quiz/index.js";
import { Game, LETTERS, persist, view } from "./state.js";

/* ---------------- noticing ---------------- */
const RUN_WORDS = ["", "Two", "Three", "Four", "Five", "Six", "Seven"];

/** The unfound difference under a tap, the one nearest its centre. */
function differenceAt(x: number, y: number, rect: DOMRect): Diff | null {
  let best: Diff | null = null,
    bestScore = Infinity;
  for (const d of Game.level!.diffs) {
    if (d.found) continue;
    const s = project(d.anchor, d.radius, rect);
    if (!s.vis || facing(d.anchor) < -0.38) continue;
    const tolerance =
      clamp(s.r * 1.15, 26, 175) + (Game.pointerType === "touch" ? 12 : 4);
    const dist = Math.hypot(x - s.x, y - s.y);
    if (dist < tolerance && dist / tolerance < bestScore) {
      best = d;
      bestScore = dist / tolerance;
    }
  }
  return best;
}

function onFoundDifference(x: number, y: number, rect: DOMRect): boolean {
  return Game.level!.diffs.some((d) => {
    if (!d.found) return false;
    const s = project(d.anchor, d.radius, rect);
    return Math.hypot(x - s.x, y - s.y) < Math.max(28, s.r * 1.1);
  });
}

export function tap(side: Side, x: number, y: number, rect: DOMRect): void {
  if (Game.mode === "quiz-ask") return quizAnswer(side);
  if (Game.mode !== "play" || !Game.level) return;
  if (Game.time < Game.blockedUntil) return;
  Game.lastInput = Game.time;
  const found = differenceAt(x, y, rect);
  if (found) return notice(found);
  if (onFoundDifference(x, y, rect))
    toastPlain("Already noticed. Look for the others.");
  else miss(side, x, y);
}

function sparkleAt(d: Diff): void {
  const ink = new THREE.Color(
    getComputedStyle(document.documentElement)
      .getPropertyValue("--marker")
      .trim() || "#ffffff",
  ).convertSRGBToLinear();
  Env.emit("sparkle", d.anchor, {
    count: 18,
    speed: 2.6,
    size: 0.42,
    life: 1.1,
    grav: -0.6,
    colors: [new THREE.Color(1, 1, 1), ink, new THREE.Color(1, 0.9, 0.6)],
  });
  const T = Game.level!.A;
  if (!T.leaves.length) return;
  Env.emit(T.bloom && T.bloom.share > 0.5 ? "petal" : "leaf", d.anchor, {
    count: 8,
    speed: 1.8,
    size: 0.26,
    life: 1.5,
    grav: -0.8,
    flutter: 2,
    colors: leafPaletteFor(T).map((h) => lin(h)),
  });
}

function foundToast(d: Diff, pts: number, first: boolean): void {
  const name = d.name || KIND[d.kind]!.name;
  const text = d.text(
    sideWord(d.side, Game.layout),
    sideWord(d.side === "A" ? "B" : "A", Game.layout),
  );
  const run = Game.combo
    ? `<span class="t-run">${RUN_WORDS[Game.combo + 1] ?? "Many"} in a row</span>`
    : "";
  const isNew = first
    ? '<span class="t-new">New in your field guide</span>'
    : "";
  toast(
    `<span class="t-letter">${d.letter}</span><span class="t-body"><span class="t-name">${name}</span><span class="t-text">${text}</span>${isNew}</span><span class="t-pts">+${pts}${run}</span>`,
    "",
    3600,
  );
}

export function notice(d: Diff): void {
  const L = Game.level!;
  d.found = true;
  Game.found++;
  const idx = Game.found - 1;
  d.letter = LETTERS[idx] ?? "";
  const dt = Game.time - Game.lastFindT;
  Game.combo = dt < 6 && idx > 0 ? Game.combo + 1 : 0;
  const quick = Math.max(0, Math.round((12 - dt) * 7));
  const pts = 100 + quick + Game.combo * 25;
  Game.lastFindT = Game.time;
  addScore(pts);
  Sound.found(idx);
  Sound.kind(d.kind);
  sparkleAt(d);
  addMark(d);
  const first = !Game.save.guide[d.kind];
  Game.save.guide[d.kind] = (Game.save.guide[d.kind] ?? 0) + 1;
  foundToast(d, pts, first);
  if (Game.hint?.d === d) Game.hint = null;
  hideCoach();
  renderProgress();
  if (Game.found >= L.diffs.length) completeLevel();
  persist();
}

function miss(side: Side, x: number, y: number): void {
  Game.misses++;
  addScore(-20);
  Sound.miss();
  drawMiss(side, x, y);
  Game.missTimes.push(Game.time);
  if (Game.missTimes.length > 3) Game.missTimes.shift();
  if (Game.missTimes.length === 3 && Game.time - Game.missTimes[0]! < 4.5) {
    Game.blockedUntil = Game.time + 1.7;
    Game.missTimes = [];
    el.breathe.hidden = false;
    setTimeout(() => {
      el.breathe.hidden = true;
    }, 1700);
  }
}

/** Turns the camera to the difference and rings it. */
function pointTo(d: Diff): void {
  const hx = d.anchor.x - Game.frame.cx,
    hz = d.anchor.z - Game.frame.cz;
  if (Math.hypot(hx, hz) > 0.5 && facing(d.anchor) < 0.75)
    view.taz = view.az + angDiff(view.az, Math.atan2(hx, hz));
  view.tzoom = 1;
  view.tpx = 0;
  view.tpy = 0;
  view.tel = 0.075;
  const a = Math.random() * TAU,
    off = d.radius * 0.55;
  const c = d.anchor
    .clone()
    .add(new V3(Math.cos(a) * off, Math.sin(a) * off * 0.6, 0));
  Game.hint = { d, until: Game.time + 4.6, c, r: d.radius * 1.75 + 0.35 };
}

export function useHint(): void {
  if (Game.mode === "admire") return nextPair();
  if (Game.mode !== "play" || !Game.level) return;
  if (Game.save.hints <= 0) {
    toastPlain("No hints left. One comes back with each finished pair.");
    return;
  }
  const left = Game.level.diffs.filter((d) => !d.found);
  left.sort((a, b) => facing(b.anchor) - facing(a.anchor));
  const d = left[0];
  if (!d) return;
  Game.save.hints--;
  Game.hintsUsed++;
  pointTo(d);
  Sound.hint();
  el.hint.classList.remove("glow");
  renderHints();
  persist();
}
