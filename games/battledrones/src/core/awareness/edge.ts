export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Where the ray from the rect's centre toward (tx, ty) leaves the rect, and
 * the ray's angle (radians, 0 = right, clockwise in screen space).
 */
export function edgePoint(
  r: Rect,
  tx: number,
  ty: number,
): { x: number; y: number; angle: number } {
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  const angle = Math.atan2(dy, dx);
  if (dx === 0 && dy === 0) return { x: cx, y: r.y0, angle: -Math.PI / 2 };
  const hx = (r.x1 - r.x0) / 2;
  const hy = (r.y1 - r.y0) / 2;
  const k = Math.min(
    dx !== 0 ? hx / Math.abs(dx) : Infinity,
    dy !== 0 ? hy / Math.abs(dy) : Infinity,
  );
  return { x: cx + dx * k, y: cy + dy * k, angle };
}

const overlaps = (a: Rect, b: Rect) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Point at perimeter distance `s` (clockwise from the top-left corner). */
function perimeterPoint(r: Rect, s: number): { x: number; y: number } {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const P = 2 * (w + h);
  s = ((s % P) + P) % P;
  if (s < w) return { x: r.x0 + s, y: r.y0 };
  if (s < w + h) return { x: r.x1, y: r.y0 + (s - w) };
  if (s < 2 * w + h) return { x: r.x1 - (s - w - h), y: r.y1 };
  return { x: r.x0, y: r.y1 - (s - 2 * w - h) };
}

function perimeterS(r: Rect, p: { x: number; y: number }): number {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const d = [
    Math.abs(p.y - r.y0),
    Math.abs(p.x - r.x1),
    Math.abs(p.y - r.y1),
    Math.abs(p.x - r.x0),
  ];
  const side = d.indexOf(Math.min(...d));
  if (side === 0) return p.x - r.x0;
  if (side === 1) return w + (p.y - r.y0);
  if (side === 2) return w + h + (r.x1 - p.x);
  return 2 * w + h + (r.y1 - p.y);
}

/**
 * Place a `size`-px square marker on the perimeter of `r` (the rect of
 * allowed marker centres) as close as possible to `p`, sliding along the
 * edge past any of `avoid` (HUD widgets, other markers). Returns null if no
 * free spot exists within `maxSlide` px of perimeter travel.
 */
export function placeOnEdge(
  r: Rect,
  p: { x: number; y: number },
  size: number,
  avoid: readonly Rect[],
  maxSlide = Infinity,
  step = 6,
): { x: number; y: number } | null {
  if (r.x1 <= r.x0 || r.y1 <= r.y0) return null;
  const P = 2 * (r.x1 - r.x0 + r.y1 - r.y0);
  const s0 = perimeterS(r, p);
  const half = size / 2;
  const free = (q: { x: number; y: number }) => {
    const box = {
      x0: q.x - half,
      y0: q.y - half,
      x1: q.x + half,
      y1: q.y + half,
    };
    return !avoid.some((a) => overlaps(box, a));
  };
  const limit = Math.min(maxSlide, P / 2);
  for (let d = 0; d <= limit; d += step) {
    const a = perimeterPoint(r, s0 + d);
    if (free(a)) return a;
    if (d === 0) continue;
    const b = perimeterPoint(r, s0 - d);
    if (free(b)) return b;
  }
  return null;
}
