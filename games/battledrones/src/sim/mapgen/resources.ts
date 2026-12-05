import { hypot } from "../fmath";
import { Terrain } from "../types";
import { terrainAt } from "../world";
import type { GrowContext } from "./context";
import type { Crossings } from "./crossings";
import { C, OPEN, S, outsideBand } from "./geometry";
import type { Pt } from "../maps/def";
import type { Reach } from "./reach";

/**
 * Scrap fields (home, the natural expansion, contested) and crystals (risky
 * ground by the bridges, the pockets and the centre), placed by ground
 * distance from each HQ. Returns the field centres, home first.
 */
export function placeResources(
  ctx: GrowContext,
  reach: Reach,
  { ends }: Crossings,
): Pt[] {
  const { p, w, rnd, r, bc, facts, fromBase } = ctx;
  const { blue, red, path } = reach;
  const fields: Pt[] = [];
  /** Share of the disc that is open land a field can lie on. */
  const openness = (x: number, y: number, rr: number) => {
    let n = 0;
    let ok = 0;
    for (let ty = Math.floor(y - rr); ty <= y + rr; ty++)
      for (let tx = Math.floor(x - rr); tx <= x + rr; tx++) {
        if (hypot(tx + 0.5 - x, ty + 0.5 - y) > rr) continue;
        n++;
        if (OPEN.includes(terrainAt(w, tx, ty))) ok++;
      }
    return n ? ok / n : 0;
  };
  const pick = (
    score: (x: number, y: number, i: number) => number,
  ): Pt | null => {
    let best: Pt | null = null;
    let bs = -Infinity;
    for (let i = 0; i < S * S; i += 1 + Math.floor(rnd() * 3)) {
      if (blue[i]! < 0 || !OPEN.includes(w.terrain[i] as Terrain)) continue;
      const x = (i % S) + 0.5;
      const y = ((i / S) | 0) + 0.5;
      if (
        fields.some(
          (f) =>
            hypot(f[0] - x, f[1] - y) < 9 ||
            hypot(S - f[0] - x, S - f[1] - y) < 9,
        )
      )
        continue;
      const s = score(x, y, i) + rnd() * 0.4;
      if (s > bs) {
        bs = s;
        best = [x, y];
      }
    }
    return best;
  };
  const field = (at: Pt | null, rr: number, t: Terrain) => {
    if (!at) return;
    p.blob(at[0], at[1], rr, t, 0.25, OPEN);
    fields.push(at);
  };
  // home: 6–9 tiles from the HQ
  field(
    pick(
      (x, y) =>
        outsideBand(hypot(x - bc[0], y - bc[1]), 6.5, 8.5) * 3 +
        openness(x, y, 2.8) * 4,
    ),
    2.1,
    Terrain.Scrap,
  );
  // the natural expansion: well inside blue's half
  field(
    pick(
      (x, y, i) =>
        outsideBand(blue[i]!, 17, 30) +
        outsideBand(red[i]! - blue[i]!, 22, 999) * 2 +
        openness(x, y, 2.4) * 4 +
        (fromBase(x, y) < 13 ? -4 : 0),
    ),
    1.8,
    Terrain.Scrap,
  );
  // contested scrap: about as far from both HQs
  const nContest = 1 + Math.floor(rnd() * 2);
  for (let k = 0; k < nContest; k++)
    field(
      pick(
        (x, y, i) =>
          outsideBand(blue[i]!, 0.3 * path, 0.55 * path) +
          outsideBand(red[i]! - blue[i]!, 0, 0.18 * path) * 2 +
          openness(x, y, 2) * 3 +
          (hypot(x - C, y - C) < 7 ? -3 : 0),
      ),
      r(1.5, 1.9),
      Terrain.Scrap,
    );
  // crystals: risky ground — by the bridges, the pockets, the centre
  const nearBridge = (x: number, y: number) =>
    ends.reduce(
      (m, e) =>
        Math.min(
          m,
          hypot(e[0] - x, e[1] - y),
          hypot(S - e[0] - x, S - e[1] - y),
        ),
      99,
    );
  const cOpen = openness(C, C, 2);
  if (
    cOpen > 0.9 &&
    blue[Math.floor(C) * S + Math.floor(C)]! >= 0 &&
    rnd() < 0.5
  ) {
    p.blob(C, C, 1.5, Terrain.Crystal, 0.2, OPEN);
    fields.push([C, C]);
    facts.crystals = "at the centre";
  }
  const nCrystal = facts.crystals ? 1 : 1 + Math.floor(rnd() * 2);
  for (let k = 0; k < nCrystal; k++)
    field(
      pick(
        (x, y, i) =>
          outsideBand(blue[i]!, 0.38 * path, 0.62 * path) +
          outsideBand(Math.abs(red[i]! - blue[i]!), 0, 0.2 * path) +
          outsideBand(nearBridge(x, y), 3, 9) * 0.8 +
          openness(x, y, 1.6) * 3,
      ),
      r(1.2, 1.5),
      Terrain.Crystal,
    );
  facts.crystals ||= ends.length ? "by the crossings" : "out in the open";
  if (
    facts.crystals !== "at the centre" &&
    ends.length &&
    fields.slice(-nCrystal).every((f) => nearBridge(f[0], f[1]) > 10)
  )
    facts.crystals = "out in no-man's-land";
  return fields;
}
