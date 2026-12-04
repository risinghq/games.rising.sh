import {
  baseDist,
  clampView,
  computeLayout,
  panelRects,
  resetView,
} from "./camera.js";
import { hideCard, linger } from "./card.js";
import {
  closeModals,
  openGuide,
  openHelp,
  setTab,
  toggleSound,
} from "./guide.js";
import { hideCoach, renderHints, renderScore } from "./hud.js";
import { beginPlay, nextPair, startLevel, transitionTo } from "./levels.js";
import { tap, useHint } from "./noticing.js";
import { $, Game, el, newSave, persist, stage, view } from "./state.js";
import { setGrowTween } from "./trees.js";
import { Sound } from "../sound/index.js";
import { DEG, clamp } from "../util.js";

/* ---------------- input ---------------- */
export const pointers = new Map();
let gesture = null;
function panelAt(x, y) {
  const R = panelRects();
  for (const side of ["A", "B"]) {
    if (side === "B" && el.app.classList.contains("single")) continue;
    const r = R[side];
    if (
      x >= r.left &&
      x <= r.right &&
      y >= r.top &&
      y <= r.bottom &&
      r.width > 4
    )
      return { side, rect: r };
  }
  return null;
}
function canLook() {
  return (
    !["boot"].includes(Game.mode) &&
    el.card.hidden &&
    el.guide.hidden &&
    el.help.hidden
  );
}
function zoomAt(rect, x, y, k) {
  const old = view.tzoom;
  view.tzoom = clamp(old * k, 0.24, 1.4);
  const kk = view.tzoom / old;
  const base = baseDist(rect.width / rect.height);
  const wpp =
    (((2 * base * view.tzoom) / kk) * Math.tan((stage.camera.fov * DEG) / 2)) /
    rect.height;
  const dx = x - rect.width / 2,
    dy = y - rect.height / 2;
  view.tpx += (dx * wpp * (1 - kk)) / base;
  view.tpy -= (dy * wpp * (1 - kk)) / base;
  clampView();
}
function panBy(rect, dx, dy) {
  const base = baseDist(rect.width / rect.height);
  const wpp =
    (2 * base * view.tzoom * Math.tan((stage.camera.fov * DEG) / 2)) /
    rect.height;
  view.tpx -= (dx * wpp) / base;
  view.tpy += (dy * wpp) / base;
  clampView();
}
export function bindInput() {
  const st = el.stage;
  st.addEventListener("pointerdown", (e) => {
    if (!canLook()) return;
    if (e.target.closest("button, #title .title-inner, #coach, #quizbar"))
      return;
    const hit = panelAt(e.clientX, e.clientY);
    if (!hit) return;
    Game.pointerType = e.pointerType || "mouse";
    try {
      st.setPointerCapture(e.pointerId);
    } catch (_) {}
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      t0: performance.now(),
      hit,
      button: e.button,
      mod: e.shiftKey || e.altKey,
    });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = {
        type: "pinch",
        d: Math.hypot(a.x - b.x, a.y - b.y),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        rect: a.hit.rect,
      };
    } else if (pointers.size === 1) gesture = { type: "maybe" };
    Sound.resume();
  });
  st.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    Game.lastInput = Game.time;
    if (pointers.size === 1 && gesture) {
      if (gesture.type === "maybe" && Math.hypot(p.x - p.x0, p.y - p.y0) > 7) {
        gesture.type =
          p.button === 1 || p.button === 2 || p.mod ? "pan" : "orbit";
        el.pA.classList.add("dragging");
        el.pB.classList.add("dragging");
      }
      if (gesture.type === "orbit") {
        view.taz -= dx * 0.0085;
        view.tel = clamp(view.tel + dy * 0.005, -0.06, 0.95);
      } else if (gesture.type === "pan") panBy(p.hit.rect, dx, dy);
    } else if (pointers.size === 2 && gesture && gesture.type === "pinch") {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y),
        cx = (a.x + b.x) / 2,
        cy = (a.y + b.y) / 2;
      const R = gesture.rect;
      if (gesture.d > 10 && d > 10)
        zoomAt(R, cx - R.left, cy - R.top, gesture.d / d);
      panBy(R, cx - gesture.cx, cy - gesture.cy);
      gesture.d = d;
      gesture.cx = cx;
      gesture.cy = cy;
    }
  });
  const end = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (
      gesture &&
      gesture.type === "maybe" &&
      pointers.size === 0 &&
      e.type === "pointerup"
    ) {
      const dt = performance.now() - p.t0;
      if (dt < 650 && p.button === 0) {
        const r = p.hit.rect;
        tap(p.hit.side, p.x - r.left, p.y - r.top, r);
      }
    }
    if (pointers.size === 0) {
      gesture = null;
      el.pA.classList.remove("dragging");
      el.pB.classList.remove("dragging");
    } else if (gesture && gesture.type === "pinch") gesture = { type: "none" };
  };
  st.addEventListener("pointerup", end);
  st.addEventListener("pointercancel", end);
  st.addEventListener("contextmenu", (e) => e.preventDefault());
  st.addEventListener(
    "wheel",
    (e) => {
      if (!canLook()) return;
      const hit = panelAt(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault();
      const k = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016);
      zoomAt(hit.rect, e.clientX - hit.rect.left, e.clientY - hit.rect.top, k);
      Game.lastInput = Game.time;
    },
    { passive: false },
  );
  window.addEventListener("keydown", (e) => {
    if (!el.guide.hidden || !el.help.hidden) {
      if (e.key === "Escape") closeModals();
      return;
    }
    if (!el.card.hidden) {
      if (e.key === "Escape") {
        e.preventDefault();
        linger();
      }
      return;
    }
    if (e.target.closest && e.target.closest("input, textarea")) return;
    const k = e.key;
    if (k === "ArrowLeft") view.taz += 0.22;
    else if (k === "ArrowRight") view.taz -= 0.22;
    else if (k === "ArrowUp") view.tel = clamp(view.tel + 0.08, -0.06, 0.95);
    else if (k === "ArrowDown") view.tel = clamp(view.tel - 0.08, -0.06, 0.95);
    else if (k === "+" || k === "=") {
      view.tzoom /= 1.2;
      clampView();
    } else if (k === "-" || k === "_") {
      view.tzoom *= 1.2;
      clampView();
    } else if (k === "h" || k === "H") useHint();
    else if (k === "r" || k === "R") resetView();
    else if (k === "m" || k === "M") toggleSound();
    else if (k === "Enter" && Game.mode === "admire") nextPair();
    else return;
    if (k.startsWith("Arrow")) e.preventDefault();
    Game.lastInput = Game.time;
  });
}

export function bindUI() {
  for (const id of [
    "app",
    "stage",
    "pA",
    "pB",
    "mA",
    "mB",
    "toasts",
    "breathe",
    "coach",
    "quizbar",
    "card",
    "guide",
    "help",
    "fallback",
    "title",
    "leafmarks",
    "score",
    "seeds",
  ])
    el[id] = $(id);
  Object.assign(el, {
    specNo: $("sp-no"),
    specName: $("sp-name"),
    specCommon: $("sp-common"),
    progText: $("prog-text"),
    hint: $("b-hint"),
    hintLbl: document.querySelector("#b-hint .hint-lbl"),
    recenter: $("b-recenter"),
    sound: $("b-sound"),
    begin: $("b-begin"),
    newWalk: $("b-newwalk"),
    titleBest: $("title-best"),
    coachText: $("coach-text"),
    coachBtn: $("b-coach"),
    qEyebrow: $("q-eyebrow"),
    qText: $("q-text"),
    qFill: $("q-fill"),
    qHint: $("q-hint"),
    cardNo: $("card-no"),
    cardName: $("card-name"),
    cardCommon: $("card-common"),
    cardLoc: $("card-loc"),
    cardFound: $("card-found"),
    cardTime: $("card-time"),
    cardMiss: $("card-miss"),
    cardNotes: $("card-notes"),
    cardRating: $("card-rating"),
    cardStamp: $("card-stamp"),
    cardPts: $("card-pts"),
    cardDate: $("card-date"),
    next: $("b-next"),
    lingerBtn: $("b-linger"),
    guideCount: $("guide-count"),
    guideKinds: $("guide-kinds"),
    guideHerb: $("guide-herb"),
    guideClose: $("b-guide-close"),
    helpClose: $("b-help-close"),
    helpWalk: $("help-walk"),
    resetBtn: $("b-reset"),
    resetConfirm: $("reset-confirm"),
    resetYes: $("b-reset-yes"),
    resetNo: $("b-reset-no"),
  });
  el.hint.addEventListener("click", () => {
    Sound.tick();
    useHint();
  });
  el.recenter.addEventListener("click", () => {
    Sound.tick();
    resetView();
  });
  el.sound.addEventListener("click", toggleSound);
  $("b-guide").addEventListener("click", () => {
    Sound.tick();
    openGuide();
  });
  $("b-help").addEventListener("click", () => {
    Sound.tick();
    openHelp();
  });
  el.guideClose.addEventListener("click", closeModals);
  el.helpClose.addEventListener("click", closeModals);
  for (const m of [el.guide, el.help])
    m.addEventListener("click", (e) => {
      if (e.target === m) closeModals();
    });
  for (const b of el.guide.querySelectorAll(".tab"))
    b.addEventListener("click", () => setTab(b.dataset.tab));
  el.next.addEventListener("click", () => {
    Sound.tick();
    nextPair();
  });
  el.lingerBtn.addEventListener("click", () => {
    Sound.tick();
    linger();
  });
  el.coachBtn.addEventListener("click", hideCoach);
  el.begin.addEventListener("click", beginGame);
  el.newWalk.addEventListener("click", () => {
    newWalk();
    beginGame();
  });
  el.resetBtn.addEventListener("click", () => {
    el.resetConfirm.hidden = false;
  });
  el.resetNo.addEventListener("click", () => {
    el.resetConfirm.hidden = true;
  });
  el.resetYes.addEventListener("click", () => {
    closeModals();
    hideCard();
    el.quizbar.hidden = true;
    el.app.classList.remove("quizmode");
    Game.quiz = null;
    newWalk();
    transitionTo(() => startLevel(1));
  });
  window.addEventListener("resize", computeLayout);
  document.addEventListener("visibilitychange", () => {
    if (!Sound.ctx) return;
    if (document.hidden) Sound.ctx.suspend();
    else if (!Game.save.muted) Sound.ctx.resume();
  });
}
function newWalk() {
  const muted = Game.save.muted;
  Game.save = newSave();
  Game.save.muted = muted;
  persist();
  renderScore();
  renderHints();
}
export function beginGame() {
  if (Game.mode !== "title") return;
  Sound.init();
  Sound.setMuted(Game.save.muted);
  Sound.resume();
  if (Game.level) Sound.setScene(Game.level.mood);
  el.title.classList.add("gone");
  setTimeout(() => {
    el.title.hidden = true;
  }, 700);
  el.app.classList.remove("single", "titlemode");
  resetView();
  view.tpx = 0;
  view.tpy = 0;
  view.tzoom = 1;
  if (Game.level && Game.level.no !== Game.save.level) {
    // the title showed an old tree; grow the current one
    transitionTo(() => startLevel(Game.save.level));
    return;
  }
  Game.mode = "growing";
  // both trees grow again, together, from the same seed
  setGrowTween(
    0,
    0.55,
    () => {
      Sound.grow();
      setGrowTween(1, 3.2, () => {
        if (Game.mode === "growing") beginPlay();
      });
    },
    (k) => k * k,
  );
}
