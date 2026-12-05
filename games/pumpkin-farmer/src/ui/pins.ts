// World pins (design §12): 48px DOM markers positioned every frame from projected 3D points (R.project), at most
// 12. A pin whose point is off screen (or under the HUD or tray) becomes an edge arrow at the nearest screen edge,
// pointing at it, so the player always knows where to look.
import { $, el, icon, need } from "./dom.js";
import { REG } from "./registry.js";
import { T } from "../sim/tuning.js";
import type { Api, PinDef, At } from "./types.js";
import type { Projected } from "../render/types.js";
import type { State } from "../sim/types.js";

/** A pin's spot on screen: its node and its point, edge arrows carry edge. */
interface PlacedPin {
  n: HTMLElement;
  x: number;
  y: number;
  edge?: boolean;
}
/** The safe rectangle pins live in. */
interface SafeRect {
  l: number;
  r: number;
  t: number;
  b: number;
}

// Pins never overlap as tap targets: a few [?] families in line at the stand fan out side by side over their heads
// instead of stacking 3-5 deep. A few passes of pairwise pushes, from the same projected points every frame (so the fan
// is steady, not jittery); the earlier pin of a pair keeps its place where it can.
const GAP = 52;
function spread(ps: PlacedPin[], rect: SafeRect) {
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++)
        moved = pushApart(ps[i], ps[j], j) || moved;
    for (const p of ps) clampInto(p, rect);
    if (!moved) break;
  }
}

/** Pushes a close pair apart, half each way; returns whether it moved them. */
function pushApart(
  a: PlacedPin | undefined,
  b: PlacedPin | undefined,
  j: number,
) {
  if (!a || !b) return false;
  let dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  if (d >= GAP) return false;
  const edge = !!(a.edge || b.edge);
  if (d < 1) {
    dx = edge ? 0 : j % 2 ? 1 : -1;
    dy = edge ? 1 : 0;
    d = 1;
  }
  const push = (GAP - d) / 2,
    k = pushDir(dx / d, dy / d, edge);
  a.x -= k.x * push;
  b.x += k.x * push;
  a.y -= k.y * push;
  b.y += k.y * push;
  return true;
}

// Side by side reads best above heads: push mostly sideways (edge arrows slide along their edge instead).
function pushDir(ux: number, uy: number, edge: boolean) {
  const unit = (u: number) => (Math.abs(u) < 0.5 ? (u < 0 ? -1 : 1) : u);
  return edge ? { x: ux, y: unit(uy) } : { x: unit(ux), y: uy * 0.5 };
}

function clampInto(p: PlacedPin, rect: SafeRect) {
  p.x = Math.max(rect.l, Math.min(rect.r, p.x));
  p.y = Math.max(rect.t + (p.edge ? 0 : 30), Math.min(rect.b, p.y));
}

/** Whether a pin drawn 58 px above its projected point sits wholly inside the safe rectangle. */
function inside(pr: Projected, rect: SafeRect) {
  return (
    pr.visible !== false &&
    pr.x >= rect.l &&
    pr.x <= rect.r &&
    pr.y - 58 >= rect.t &&
    pr.y <= rect.b
  );
}

/** The edge arrow for an off-screen point: walk from the centre toward it until the safe rectangle's edge. An arrow is
 * 44 px and centred on its point, so its band starts 26 px below the rectangle's top. */
function edgeArrow(pr: Projected, rect: SafeRect) {
  const cx = (rect.l + rect.r) / 2,
    cy = (rect.t + rect.b) / 2,
    top = rect.t + 26;
  const dx = pr.x - cx;
  let dy = pr.y - cy;
  if (pr.visible === false && dx === 0 && dy === 0) dy = 1;
  const k = Math.min(
    1,
    Math.abs((rect.r - cx) / (dx || 1e-6)),
    Math.abs(((dy < 0 ? top : rect.b) - cy) / (dy || 1e-6)),
  );
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

function shown(def: PinDef, s: State) {
  try {
    return def.when(s);
  } catch {
    return false;
  }
}

// A popup anchored to a world point (the squish buttons) is placed with the pins every frame, so it follows the camera
// as the player pans, and is kept inside the same safe rectangle: the #pins layer sits under the HUD and the tray, so a
// popup left at its raw projected point could end up behind them where it can't be tapped. The popup is drawn centred
// above its point (translate(-50%, -100%)), w x h px; returns the clamped point.
export const anchored = new Map<
  HTMLElement,
  {
    pos: () => At;
    lift?: number;
    place?: (pr: Projected, rect: SafeRect, n: HTMLElement) => void;
  }
>(); // node -> { pos: () => world point { x, y, z }, lift: px the popup sits above it,
//   place?(pr, rect, node): places the node itself (the bubble flips below its point) }
export function fitPopup(
  x: number,
  y: number,
  w: number,
  h: number,
  rect: SafeRect,
) {
  const l = rect.l - 30 + w / 2 + 8,
    r = rect.r + 30 - w / 2 - 8;
  return {
    x: l > r ? (rect.l + rect.r) / 2 : Math.max(l, Math.min(r, x)),
    y: Math.max(rect.t + h, Math.min(rect.b, y)),
  };
}

export function createPins(api: Api) {
  const root = need("#pins");
  const nodes = new Map<string, HTMLElement>();

  function node(def: PinDef) {
    let n = nodes.get(def.id);
    if (!n) {
      // (def.cls: a pin style, e.g. track A's gold ✦ "delight" pin: something happened, have a look)
      n = el("button.pin", {
        class: def.cls || null,
        "aria-label": def.label || def.id,
        "data-tip": def.label || null,
        html: icon(def.icon || "alert") + '<span class="arrow"></span>',
      });
      n.addEventListener("click", (e) => {
        e.stopPropagation();
        api.haptic(8);
        api.sound("tick");
        def.onTap(api);
      });
      root.append(n);
      nodes.set(def.id, n);
    }
    return n;
  }
  // Safe rectangle for pins: below everything at the top (the HUD, the goal chip and, on weekends, the Route 46 row),
  // above the tray. A pin is drawn 58 px above its point (.pin margin), so a pin is inside when its point is 58 px below t.
  const bottomOf = (sel: string) => {
    const n = $(sel);
    return n && n.offsetParent !== null ? n.getBoundingClientRect().bottom : 0;
  };
  function safeRect() {
    const top =
      Math.max(
        bottomOf("#hud") || 60,
        bottomOf("#nextup .goal"),
        bottomOf("#wkrow .wk"),
      ) + 6;
    const bottom =
      ($("#tray")?.getBoundingClientRect().top || innerHeight - 130) - 10;
    return {
      l: 30,
      r: innerWidth - 30,
      t: top,
      b: Math.max(top + 100, bottom),
    };
  }

  // A pin's node, styled, at its point in rect or as an edge arrow; null when the pin is hidden or has no projected point.
  function placePin(def: PinDef, s: State, rect: SafeRect): PlacedPin | null {
    if (!shown(def, s)) return null;
    const p = def.pos(s);
    if (!p) return null;
    const pr = api.R.project(p.x, p.y ?? 0, p.z);
    if (!pr) return null;
    const n = node(def);
    n.classList.toggle("urgent", !!def.urgent?.(s));
    if (inside(pr, rect)) {
      n.classList.remove("edge");
      return { n, x: pr.x, y: pr.y };
    }
    const e = edgeArrow(pr, rect);
    n.classList.add("edge");
    const arrow = n.querySelector<HTMLElement>(".arrow");
    if (arrow) arrow.style.transform = `rotate(${e.angle}rad)`;
    return { n, x: e.x, y: e.y, edge: true };
  }
  function placeAnchored(rect: SafeRect) {
    for (const [n, a] of anchored) {
      if (!n.isConnected) {
        anchored.delete(n);
        continue;
      }
      const p = a.pos(),
        pr = api.R.project(p.x, p.y ?? 0, p.z);
      if (!pr) continue;
      if (a.place) {
        a.place(pr, rect, n);
        continue;
      }
      const f = fitPopup(
        pr.x,
        pr.y - (a.lift || 0),
        n.offsetWidth,
        n.offsetHeight,
        rect,
      );
      n.style.left = `${f.x}px`;
      n.style.top = `${f.y}px`;
    }
  }
  function placeAll(s: State, live: Set<string>) {
    const rect = safeRect();
    const placed: PlacedPin[] = [];
    for (const def of REG.pins) {
      if (placed.length >= T.ui.maxPins) break;
      const pin = placePin(def, s, rect);
      if (!pin) continue;
      live.add(def.id);
      placed.push(pin);
    }
    spread(placed, rect);
    for (const p of placed)
      p.n.style.transform = `translate(${p.x}px, ${p.y}px)`;
    placeAnchored(rect);
  }

  return {
    sync(s: State) {
      const live = new Set<string>();
      if (s && typeof api.R?.project === "function") placeAll(s, live);
      for (const [id, n] of nodes)
        if (!live.has(id)) {
          n.remove();
          nodes.delete(id);
        }
    },
    clear() {
      for (const n of nodes.values()) n.remove();
      nodes.clear();
    },
    get count() {
      return nodes.size;
    }, // pins on screen now (rulings R12: at most 12; the quiet-day hurry waits for none)
  };
}
