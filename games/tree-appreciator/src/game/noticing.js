import * as THREE from "three";
import { KIND } from "../data.js";
import { sideWord } from "../differences/placement.js";
import { Env } from "../environment/index.js";
import { facing, project } from "./camera.js";
import { completeLevel } from "./completion.js";
import {
  addMark,
  addScore,
  hideCoach,
  renderHints,
  renderProgress,
  svgEl,
  toast,
  toastPlain,
} from "./hud.js";
import { nextPair } from "./levels.js";
import { quizAnswer } from "./quiz.js";
import { Game, LETTERS, el, persist, view } from "./state.js";
import { leafPaletteFor } from "../geometry/leaves.js";
import { Sound } from "../sound/index.js";
import { TAU, V3, angDiff, clamp, lin } from "../util.js";

/* ---------------- noticing ---------------- */
export function tap(side, x, y, rect) {
  if (Game.mode === "quiz-ask") return quizAnswer(side);
  if (Game.mode !== "play") return;
  if (Game.time < Game.blockedUntil) return;
  Game.lastInput = Game.time;
  let best = null,
    bestS = 1e9;
  for (const d of Game.level.diffs) {
    if (d.found) continue;
    const s = project(d.anchor, d.radius, rect);
    if (!s.vis || facing(d.anchor) < -0.38) continue;
    const tol =
      clamp(s.r * 1.15, 26, 175) + (Game.pointerType === "touch" ? 12 : 4);
    const dd = Math.hypot(x - s.x, y - s.y);
    if (dd < tol && dd / tol < bestS) {
      best = d;
      bestS = dd / tol;
    }
  }
  if (best) return notice(best);
  for (const d of Game.level.diffs) {
    if (!d.found) continue;
    const s = project(d.anchor, d.radius, rect);
    if (Math.hypot(x - s.x, y - s.y) < Math.max(28, s.r * 1.1)) {
      toastPlain("Already noticed. Look for the others.");
      return;
    }
  }
  miss(side, x, y);
}
export function notice(d) {
  d.found = true;
  Game.found++;
  const idx = Game.found - 1;
  d.letter = LETTERS[idx];
  const dt = Game.time - Game.lastFindT;
  Game.combo = dt < 6 && idx > 0 ? Game.combo + 1 : 0;
  const quick = Math.max(0, Math.round((12 - dt) * 7));
  const pts = 100 + quick + Game.combo * 25;
  Game.lastFindT = Game.time;
  addScore(pts);
  Sound.found(idx);
  Sound.kind(d.kind);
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
  const T = Game.level.A;
  if (T.leaves.length)
    Env.emit(T.bloom && T.bloom.share > 0.5 ? "petal" : "leaf", d.anchor, {
      count: 8,
      speed: 1.8,
      size: 0.26,
      life: 1.5,
      grav: -0.8,
      flutter: 2,
      colors: leafPaletteFor(T).map((h) => lin(h)),
    });
  addMark(d);
  const first = !Game.save.guide[d.kind];
  Game.save.guide[d.kind] = (Game.save.guide[d.kind] || 0) + 1;
  const kind = KIND[d.kind];
  const name = d.name || kind.name;
  const text = d.text(
    sideWord(d.side, Game.layout),
    sideWord(d.side === "A" ? "B" : "A", Game.layout),
  );
  const run = Game.combo
    ? `<span class="t-run">${["", "Two", "Three", "Four", "Five", "Six", "Seven"][Game.combo + 1] || "Many"} in a row</span>`
    : "";
  toast(
    `<span class="t-letter">${d.letter}</span><span class="t-body"><span class="t-name">${name}</span><span class="t-text">${text}</span>${first ? '<span class="t-new">New in your field guide</span>' : ""}</span><span class="t-pts">+${pts}${run}</span>`,
    "",
    3600,
  );
  if (Game.hint && Game.hint.d === d) Game.hint = null;
  hideCoach();
  renderProgress();
  if (Game.found >= Game.level.diffs.length) completeLevel();
  persist();
}
function miss(side, x, y) {
  Game.misses++;
  addScore(-20);
  Sound.miss();
  const svg = side === "A" ? el.mA : el.mB;
  const g = svgEl(
    "g",
    { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` },
    svg,
  );
  const inner = svgEl("g", { class: "miss" }, g);
  svgEl("path", { d: "M-7 -7L7 7M7 -7L-7 7" }, inner);
  setTimeout(() => g.remove(), 950);
  Game.missTimes.push(Game.time);
  if (Game.missTimes.length > 3) Game.missTimes.shift();
  if (Game.missTimes.length === 3 && Game.time - Game.missTimes[0] < 4.5) {
    Game.blockedUntil = Game.time + 1.7;
    Game.missTimes = [];
    el.breathe.hidden = false;
    setTimeout(() => {
      el.breathe.hidden = true;
    }, 1700);
  }
}
export function useHint() {
  if (Game.mode === "admire") return nextPair();
  if (Game.mode !== "play") return;
  if (Game.save.hints <= 0) {
    toastPlain("No hints left. One comes back with each finished pair.");
    return;
  }
  const left = Game.level.diffs.filter((d) => !d.found);
  if (!left.length) return;
  left.sort((a, b) => facing(b.anchor) - facing(a.anchor));
  const d = left[0];
  Game.save.hints--;
  Game.hintsUsed++;
  const hx = d.anchor.x - (Game.frame.cx || 0),
    hz = d.anchor.z - (Game.frame.cz || 0);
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
  Sound.hint();
  el.hint.classList.remove("glow");
  renderHints();
  persist();
}
