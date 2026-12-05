import { hypot } from "../fmath";
import type { UplinkDef } from "../objectives";
import { hash32 } from "../rand";
import { Terrain } from "../types";
import { terrainAt } from "../world";
import type { GrowContext } from "./context";
import { C, S, isGround, outsideBand } from "./geometry";
import type { Pt } from "../maps/def";
import type { Reach } from "./reach";

export interface Sites {
  uplinks: UplinkDef[];
  dropSites: Pt[];
}

/** Uplinks and drop sites: open, reachable ground away from both bases. */
export function placeSites(
  ctx: GrowContext,
  { blue, red, path }: Reach,
): Sites {
  const { w, rnd, sub, fromBase } = ctx;
  const g = w.terrain;
  const roomy = (x: number, y: number) => {
    for (let oy = -1; oy <= 1; oy++)
      for (let ox = -1; ox <= 1; ox++)
        if (!isGround(terrainAt(w, Math.floor(x) + ox, Math.floor(y) + oy)))
          return false;
    return true;
  };
  const spots: Pt[] = [];
  const spot = (
    score: (x: number, y: number, i: number) => number,
    gap: number,
  ): Pt | null => {
    let best: Pt | null = null;
    let bs = -Infinity;
    for (let i = 0; i < S * S; i++) {
      if (
        blue[i]! < 0 ||
        red[i]! < 0 ||
        !isGround(g[i]!) ||
        g[i] === Terrain.Bridge
      )
        continue;
      const x = (i % S) + 0.5;
      const y = ((i / S) | 0) + 0.5;
      if (fromBase(x, y) < 13 || !roomy(x, y)) continue;
      if (
        spots.some(
          (q) =>
            hypot(q[0] - x, q[1] - y) < gap ||
            hypot(S - q[0] - x, S - q[1] - y) < gap,
        )
      )
        continue;
      const s = score(x, y, i) + (hash32(sub, i) / 4294967296) * 0.3;
      if (s > bs) {
        bs = s;
        best = [x, y];
      }
    }
    if (best) spots.push(best);
    return best;
  };
  const uplinks: UplinkDef[] = [];
  const ci = Math.floor(C) * S + Math.floor(C);
  if (
    blue[ci]! >= 0 &&
    roomy(C, C) &&
    g[ci] !== Terrain.Bridge &&
    rnd() < 0.7
  ) {
    uplinks.push([C, C]);
    spots.push([C, C]);
  }
  const nUp = uplinks.length
    ? Math.floor(rnd() * 2)
    : 1 + Math.floor(rnd() * 2);
  for (let k = 0; k < nUp; k++) {
    const u = spot(
      (x, y, i) =>
        outsideBand(Math.abs(red[i]! - blue[i]!), 0, 0.12 * path) * 2 +
        outsideBand(hypot(x - S + x, y - S + y), 24, 999) +
        outsideBand(blue[i]!, 0.3 * path, 0.7 * path) -
        hypot(x - C, y - C) / 30,
      18,
    );
    if (u) uplinks.push(u);
  }
  const dropSites: Pt[] = [];
  for (const [lo, hi] of [
    [0.22, 0.34],
    [0.32, 0.44],
    [0.42, 0.52],
  ] as const) {
    const d = spot(
      (_x, _y, i) =>
        outsideBand(blue[i]!, lo * path, hi * path) * 2 +
        outsideBand(red[i]! - blue[i]!, 0, 999),
      9,
    );
    if (d) dropSites.push(d);
  }
  return { uplinks, dropSites };
}
