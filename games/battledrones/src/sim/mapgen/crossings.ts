import { atan2, cos, hypot, sin } from "../fmath";
import { Terrain } from "../types";
import { terrainAt } from "../world";
import type { GrowContext } from "./context";
import { C, G, OPEN, S, WET, tangent } from "./geometry";
import type { Pt } from "../maps/def";
import type { Water } from "./layout";
import { numWord } from "./naming";

/** The bridges a pass threw: both ends of each, and each span with its mirror. */
export interface Crossings {
  ends: Pt[];
  spans: [Pt, Pt][];
}

/** Bridges straight across the water, fords where the biome allows, and the lake's causeway. */
export function buildCrossings(ctx: GrowContext, water: Water): Crossings {
  const { p, rnd, r, fl, facts, fromBase } = ctx;
  const crossings: Crossings = { ends: [], spans: [] };
  const bridgeAt = (c: Pt, dir: Pt, maxLen = 16) =>
    throwBridge(ctx, crossings, c, dir, maxLen);
  let bridges = 0;
  for (const rv of water.rivers) {
    const L = rv.pts.length;
    const lo = 0.18;
    const hi = rv.centre ? 0.72 : 0.85;
    const used: number[] = [];
    for (let k = 0; k < rv.bridges; k++) {
      // spread along the river: each in its own stretch, jittered
      const f = lo + ((k + 0.25 + rnd() * 0.5) / rv.bridges) * (hi - lo);
      const i = Math.floor(f * (L - 1));
      const c = rv.pts[i]!;
      if (
        fromBase(c[0], c[1]) < 12 ||
        c[0] < 3 ||
        c[1] < 3 ||
        c[0] > S - 3 ||
        c[1] > S - 3
      )
        continue;
      if (
        used.some((j) => hypot(rv.pts[j]![0] - c[0], rv.pts[j]![1] - c[1]) < 12)
      )
        continue;
      if (bridgeAt(c, tangent(rv.pts, i))) {
        used.push(i);
        bridges += 2;
      }
    }
    if (rv.centre && bridgeAt([C, C], tangent(rv.pts, L - 1))) bridges += 1;
    if (fl.fords && rnd() < 0.75) {
      // a ford in the longest gap between bridges
      const f = used.length
        ? used.reduce((a, b) => a + b, 0) / used.length / (L - 1) < 0.5
          ? r(0.7, 0.8)
          : r(0.2, 0.3)
        : 0.5;
      const i = Math.floor(f * (L - 1));
      const c = rv.pts[i]!;
      const t = tangent(rv.pts, i);
      if (
        fromBase(c[0], c[1]) >= 12 &&
        !used.some((j) => Math.abs(j - i) < 6)
      ) {
        p.stroke(
          [
            [c[0] - t[1] * (rv.w + 2), c[1] + t[0] * (rv.w + 2)],
            [c[0] + t[1] * (rv.w + 2), c[1] - t[0] * (rv.w + 2)],
          ],
          3.2,
          Terrain.Shallows,
          0.15,
          [Terrain.Water],
        );
        facts.fords += 2;
      }
    }
  }
  // the lake's causeway: a long bridge out to an island at the very centre
  if (water.lakeR && rnd() < 0.55) {
    p.blob(C, C, r(2.6, 3.4), G, 0.15, [Terrain.Water, Terrain.Deep]);
    const a = r(0.15, 0.35) * Math.PI;
    if (
      bridgeAt(
        [C + cos(a) * 3.2, C - sin(a) * 3.2],
        [sin(a), cos(a)],
        water.lakeR + 6,
      )
    )
      bridges += 2;
    facts.extra = ", a causeway to the island";
  }
  if (water.spine)
    facts.extra = `, ${numWord(water.passes.reduce((n, q) => n + (q[0] === C ? 1 : 2), 0))} passes through the rock`;
  facts.bridges = bridges;
  return crossings;
}

/** A deck across the water at `c`, along `dir`, with road leading off both ends; false when it can't span. */
function throwBridge(
  { p, w }: GrowContext,
  crossings: Crossings,
  c: Pt,
  dir: Pt,
  maxLen: number,
): boolean {
  // squared to the grid or its diagonal: tiles lay those as clean straight bands (any other slant
  // is a ragged staircase that no deck fits)
  const q = Math.round(atan2(dir[0], -dir[1]) / (Math.PI / 4)) * (Math.PI / 4);
  const n: Pt = [
    Math.round(cos(q) * 1e6) / 1e6,
    Math.round(sin(q) * 1e6) / 1e6,
  ];
  const reach = (sg: number) => {
    for (let d = 0; d < maxLen; d += 0.5)
      if (
        !WET.includes(
          terrainAt(
            w,
            Math.floor(c[0] + n[0] * d * sg),
            Math.floor(c[1] + n[1] * d * sg),
          ),
        )
      )
        return d;
    return -1;
  };
  const a = reach(1);
  const b = reach(-1);
  if (a < 0 || b < 0 || a + b < 1) return false;
  const A: Pt = [c[0] + n[0] * (a + 0.9), c[1] + n[1] * (a + 0.9)];
  const B: Pt = [c[0] - n[0] * (b + 0.9), c[1] - n[1] * (b + 0.9)];
  p.stroke([A, B], 2.4, Terrain.Bridge, 0, WET);
  p.stroke(
    [
      [c[0] + n[0] * (a + 3.5), c[1] + n[1] * (a + 3.5)],
      [c[0] - n[0] * (b + 3.5), c[1] - n[1] * (b + 3.5)],
    ],
    2.4,
    Terrain.Road,
    0,
    [...OPEN, Terrain.Shallows],
  );
  crossings.ends.push(A, B);
  crossings.spans.push(
    [A, B],
    [
      [S - A[0], S - A[1]],
      [S - B[0], S - B[1]],
    ],
  );
  return true;
}
