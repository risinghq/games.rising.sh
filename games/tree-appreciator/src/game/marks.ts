import type { Diff, Side } from "../differences/types.js";
import { RNG, TAU, clamp, hashStr } from "../util.js";
import { facing, project } from "./camera.js";
import { el } from "./dom.js";
import { Game, SVGNS } from "./state.js";

/* Ink drawn over the panels: a ring around each noticed difference, the ring
   that a hint points with, and the cross left by a miss. */
interface Mark {
  g: SVGGElement;
  ring: SVGGElement;
  badge: SVGGElement;
  halo: SVGPathElement;
  ink: SVGPathElement;
  lastR: number;
}

const marks = new WeakMap<Diff, Record<Side, Mark>>();
const hintRings: Partial<Record<Side, SVGGElement>> = {};

const svgOf = (side: Side): SVGSVGElement => (side === "A" ? el.mA : el.mB);

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
  parent?: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]!);
  if (parent) parent.appendChild(e);
  return e;
}

/** A hand-drawn loop that overshoots its start a little. */
function inkPath(seed: number): string {
  const r = new RNG(seed),
    start = r.range(0, TAU),
    over = r.range(0.35, 0.6),
    N = 44;
  const w1 = r.range(0, 6),
    w2 = r.range(0, 6),
    sx = r.range(1.0, 1.1),
    sy = r.range(0.86, 0.96);
  let d = "";
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      a = start + t * (TAU + over);
    const rr =
      1 + 0.045 * Math.sin(a * 2 + w1) + 0.03 * Math.sin(a * 3 + w2) + t * 0.1;
    d +=
      (i ? "L" : "M") +
      (Math.cos(a) * rr * sx).toFixed(3) +
      " " +
      (Math.sin(a) * rr * sy).toFixed(3);
  }
  return d;
}

function drawMark(side: Side, path: string, letter: string): Mark {
  const g = svgEl("g", { class: "mk" }, svgOf(side));
  const ring = svgEl("g", {}, g);
  const halo = svgEl(
    "path",
    { d: path, class: "mk-halo mk-draw", pathLength: "1" },
    ring,
  );
  const ink = svgEl(
    "path",
    { d: path, class: "mk-ink mk-draw", pathLength: "1" },
    ring,
  );
  const badge = svgEl("g", {}, g);
  svgEl("circle", { r: "11.5", class: "mk-badge" }, badge);
  svgEl("text", { class: "mk-letter", y: "0.5" }, badge).textContent = letter;
  return { g, ring, badge, halo, ink, lastR: 0 };
}

export function addMark(d: Diff): void {
  const path = inkPath(hashStr(d.kind + ":" + Game.level!.no));
  marks.set(d, {
    A: drawMark("A", path, d.letter),
    B: drawMark("B", path, d.letter),
  });
}

export function clearMarks(): void {
  el.mA.innerHTML = "";
  el.mB.innerHTML = "";
  hintRings.A = hintRings.B = undefined;
}

/** A cross where the player tapped and found nothing. */
export function drawMiss(side: Side, x: number, y: number): void {
  const g = svgEl(
    "g",
    { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` },
    svgOf(side),
  );
  const inner = svgEl("g", { class: "miss" }, g);
  svgEl("path", { d: "M-7 -7L7 7M7 -7L-7 7" }, inner);
  setTimeout(() => g.remove(), 950);
}

/** Moves each panel's marks and hint ring to where the camera now sees them. */
export function updateMarks(side: Side, rect: DOMRect): void {
  placeFoundMarks(side, rect);
  placeHintRing(side, rect);
}

function placeFoundMarks(side: Side, rect: DOMRect): void {
  const L = Game.level;
  const shown =
    Game.mode === "play" ||
    Game.mode === "done" ||
    Game.mode === "admire" ||
    Game.mode === "card";
  if (!L || !shown) return;
  for (const d of L.diffs) {
    const m = marks.get(d)?.[side];
    if (!d.found || !m) continue;
    const s = project(d.anchor, d.radius, rect);
    const r = clamp(s.r * 1.08, 18, 240);
    m.g.setAttribute(
      "transform",
      `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`,
    );
    m.ring.setAttribute("transform", `scale(${r.toFixed(1)})`);
    if (Math.abs(m.lastR - r) > 0.5) {
      m.lastR = r;
      m.halo.style.strokeWidth = (6.5 / r).toFixed(4);
      m.ink.style.strokeWidth = (3.2 / r).toFixed(4);
    }
    m.badge.setAttribute(
      "transform",
      `translate(${(r * 0.76).toFixed(1)} ${(-r * 0.7).toFixed(1)})`,
    );
    m.g.classList.toggle("back", facing(d.anchor) < -0.25);
    m.g.style.display = s.vis ? "" : "none";
  }
}

function hintRingFor(side: Side): SVGGElement {
  let g = hintRings[side];
  if (!g) {
    g = svgEl("g", {}, svgOf(side));
    svgEl("circle", { r: "1", class: "hintwash" }, g);
    svgEl("circle", { r: "1", class: "hintring" }, g);
    hintRings[side] = g;
  }
  return g;
}

function placeHintRing(side: Side, rect: DOMRect): void {
  const H = Game.hint;
  if (H && Game.time < H.until && Game.mode === "play") {
    const g = hintRingFor(side);
    const s = project(H.c, H.r, rect);
    const pulse = 1 + 0.05 * Math.sin(Game.time * 5);
    const rr = Math.max(60, s.r) * pulse;
    g.setAttribute(
      "transform",
      `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) scale(${rr.toFixed(1)})`,
    );
    const ring = g.lastElementChild as SVGElement;
    ring.style.strokeWidth = (2 / rr).toFixed(4);
    ring.style.strokeDasharray = `${(6 / rr).toFixed(4)} ${(9 / rr).toFixed(4)}`;
    g.style.opacity = String(clamp((H.until - Game.time) / 0.8, 0, 1));
    return;
  }
  const g = hintRings[side];
  if (!g) return;
  g.remove();
  hintRings[side] = undefined;
  if (!hintRings.A && !hintRings.B && H && Game.time >= H.until)
    Game.hint = null;
}
