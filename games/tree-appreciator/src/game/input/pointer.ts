import type { Side } from "../../differences/types.js";
import { Sound } from "../../sound/index.js";
import { DEG, clamp } from "../../util.js";
import { baseDist, clampView, panelRects } from "../camera.js";
import { el } from "../dom.js";
import { tap } from "../noticing.js";
import { Game, stage, view } from "../state.js";

/* ---------------- pointer: tap, orbit, pan, pinch and wheel zoom ---------------- */
const DRAG_START_PX = 7;
const TAP_MAX_MS = 650;
const ZOOM_MIN = 0.24;
const ZOOM_MAX = 1.4;

interface Hit {
  side: Side;
  rect: DOMRect;
}

interface Pointer {
  x: number;
  y: number;
  x0: number;
  y0: number;
  t0: number;
  hit: Hit;
  button: number;
  modifier: boolean;
}

type Gesture =
  | { type: "none" }
  | { type: "maybe" }
  | { type: "orbit" }
  | { type: "pan" }
  | { type: "pinch"; d: number; cx: number; cy: number; rect: DOMRect };

export const pointers = new Map<number, Pointer>();
let gesture: Gesture | null = null;

function panelAt(x: number, y: number): Hit | null {
  const rects = panelRects();
  for (const side of ["A", "B"] as const) {
    if (side === "B" && el.app.classList.contains("single")) continue;
    const rect = rects[side];
    if (
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom &&
      rect.width > 4
    )
      return { side, rect };
  }
  return null;
}

function canLook(): boolean {
  const modalOpen = !el.card.hidden || !el.guide.hidden || !el.help.hidden;
  return Game.mode !== "boot" && !modalOpen;
}

function worldPerPixel(rect: DOMRect, zoom: number): number {
  const base = baseDist(rect.width / rect.height);
  return (
    (2 * base * zoom * Math.tan((stage.camera.fov * DEG) / 2)) / rect.height
  );
}

/** Zooms by factor `k` while keeping the point under (x, y) still. */
function zoomAt(rect: DOMRect, x: number, y: number, k: number): void {
  const old = view.tzoom;
  view.tzoom = clamp(old * k, ZOOM_MIN, ZOOM_MAX);
  const applied = view.tzoom / old;
  const base = baseDist(rect.width / rect.height);
  const wpp = worldPerPixel(rect, old);
  const dx = x - rect.width / 2,
    dy = y - rect.height / 2;
  view.tpx += (dx * wpp * (1 - applied)) / base;
  view.tpy -= (dy * wpp * (1 - applied)) / base;
  clampView();
}

function panBy(rect: DOMRect, dx: number, dy: number): void {
  const base = baseDist(rect.width / rect.height);
  const wpp = worldPerPixel(rect, view.tzoom);
  view.tpx -= (dx * wpp) / base;
  view.tpy += (dy * wpp) / base;
  clampView();
}

function setDragging(on: boolean): void {
  el.pA.classList.toggle("dragging", on);
  el.pB.classList.toggle("dragging", on);
}

function pinchOf(): { d: number; cx: number; cy: number } | null {
  const [a, b] = [...pointers.values()];
  if (!a || !b) return null;
  return {
    d: Math.hypot(a.x - b.x, a.y - b.y),
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2,
  };
}

function onDown(e: PointerEvent): void {
  if (!canLook()) return;
  const target = e.target;
  if (
    target instanceof Element &&
    target.closest("button, #title .title-inner, #coach, #quizbar")
  )
    return;
  const hit = panelAt(e.clientX, e.clientY);
  if (!hit) return;
  Game.pointerType = e.pointerType || "mouse";
  try {
    el.stage.setPointerCapture(e.pointerId);
  } catch {
    /* a synthetic pointer has nothing to capture */
  }
  pointers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    x0: e.clientX,
    y0: e.clientY,
    t0: performance.now(),
    hit,
    button: e.button,
    modifier: e.shiftKey || e.altKey,
  });
  if (pointers.size === 2) {
    const pinch = pinchOf()!;
    gesture = { type: "pinch", ...pinch, rect: hit.rect };
  } else if (pointers.size === 1) gesture = { type: "maybe" };
  Sound.resume();
}

function onMove(e: PointerEvent): void {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  Game.lastInput = Game.time;
  if (pointers.size === 1 && gesture) {
    if (
      gesture.type === "maybe" &&
      Math.hypot(p.x - p.x0, p.y - p.y0) > DRAG_START_PX
    ) {
      gesture =
        p.button === 1 || p.button === 2 || p.modifier
          ? { type: "pan" }
          : { type: "orbit" };
      setDragging(true);
    }
    if (gesture.type === "orbit") {
      view.taz -= dx * 0.0085;
      view.tel = clamp(view.tel + dy * 0.005, -0.06, 0.95);
    } else if (gesture.type === "pan") panBy(p.hit.rect, dx, dy);
  } else if (pointers.size === 2 && gesture?.type === "pinch") {
    const now = pinchOf();
    if (!now) return;
    const rect = gesture.rect;
    if (gesture.d > 10 && now.d > 10)
      zoomAt(rect, now.cx - rect.left, now.cy - rect.top, gesture.d / now.d);
    panBy(rect, now.cx - gesture.cx, now.cy - gesture.cy);
    gesture = { type: "pinch", ...now, rect };
  }
}

function onEnd(e: PointerEvent): void {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  const wasTap =
    gesture?.type === "maybe" &&
    pointers.size === 0 &&
    e.type === "pointerup" &&
    performance.now() - p.t0 < TAP_MAX_MS &&
    p.button === 0;
  if (wasTap) {
    const r = p.hit.rect;
    tap(p.hit.side, p.x - r.left, p.y - r.top, r);
  }
  if (pointers.size === 0) {
    gesture = null;
    setDragging(false);
  } else if (gesture?.type === "pinch") gesture = { type: "none" };
}

function onWheel(e: WheelEvent): void {
  if (!canLook()) return;
  const hit = panelAt(e.clientX, e.clientY);
  if (!hit) return;
  e.preventDefault();
  const k = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016);
  zoomAt(hit.rect, e.clientX - hit.rect.left, e.clientY - hit.rect.top, k);
  Game.lastInput = Game.time;
}

export function bindPointer(): void {
  const st = el.stage;
  st.addEventListener("pointerdown", onDown);
  st.addEventListener("pointermove", onMove);
  st.addEventListener("pointerup", onEnd);
  st.addEventListener("pointercancel", onEnd);
  st.addEventListener("contextmenu", (e) => e.preventDefault());
  st.addEventListener("wheel", onWheel, { passive: false });
}
