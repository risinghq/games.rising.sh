import { TERRAIN } from "../balance";
import { hypot } from "../fmath";
import { valueNoise } from "../maps/noise";
import { Terrain } from "../types";
import type { Pt } from "../maps/def";
import { RANDOM_MAP_SIZE } from "./ids";

export const S = RANDOM_MAP_SIZE;
export const C = S / 2;
export const G = Terrain.Ground;
export const OPEN = [Terrain.Ground, Terrain.Rough, Terrain.Forest];
export const WET = [Terrain.Water, Terrain.Deep];

export const isGround = (t: number): boolean => TERRAIN[t as Terrain].ground;

/** mulberry32: a small, fast, well-mixed stream of floats in [0, 1). */
export function stream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Catmull-Rom through the control points, then meandered sideways by noise (pinned at both ends). */
export function curve(ctrl: Pt[], amp: number, seed: number): Pt[] {
  const P = (i: number): Pt => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))]!;
  const pts: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const n = Math.max(2, Math.ceil(hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(P(ctrl.length - 1));
  let total = 0;
  const along = pts.map(
    (p, i) =>
      (total += i ? hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0),
  );
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const env = Math.min(1, along[i]! / 10, (total - along[i]!) / 10);
    const off =
      ((valueNoise(along[i]! / 13, 0.5, seed) - 0.5) * 2 +
        (valueNoise(along[i]! / 5, 9.5, seed) - 0.5) * 0.5) *
      amp *
      env;
    return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off];
  });
}

/** Unit direction along a polyline at point i. */
export function tangent(pts: Pt[], i: number): Pt {
  const a = pts[Math.max(0, i - 3)]!;
  const b = pts[Math.min(pts.length - 1, i + 3)]!;
  const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

/** 0 inside [lo, hi], falling off linearly (per 4 units) outside: a soft target range for scoring. */
export const outsideBand = (v: number, lo: number, hi: number): number =>
  v < lo ? (v - lo) / 4 : v > hi ? (hi - v) / 4 : 0;
