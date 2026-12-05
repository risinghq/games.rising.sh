import { cos, hypot, sin } from "../fmath";
import { valueNoise } from "../maps/noise";
import { hash32, saltOf } from "../rand";
import { Terrain } from "../types";
import type { GrowContext } from "./context";
import { C, G, OPEN, S } from "./geometry";
import type { Crossings } from "./crossings";

/** Rock outcrops and ridges, then woods and rough ground by noise, kept off the bridges and bases. */
export function growCover(ctx: GrowContext, { ends }: Crossings): void {
  const nearEnd = (x: number, y: number, d: number) =>
    ends.some(
      (e) =>
        hypot(e[0] - x, e[1] - y) < d || hypot(S - e[0] - x, S - e[1] - y) < d,
    );
  scatterRocks(ctx, nearEnd);
  growWoods(ctx, nearEnd);
}

function scatterRocks(
  { p, rnd, r, fl, def, fromBase }: GrowContext,
  nearEnd: (x: number, y: number, d: number) => boolean,
): void {
  const nRocks = Math.round((7 + rnd() * 5) * fl.rock);
  for (let i = 0; i < nRocks; i++) {
    const x = r(3, S - 3);
    const y = r(3, S - 3);
    if (fromBase(x, y) < 13 || nearEnd(x, y, 7) || hypot(x - C, y - C) < 4)
      continue;
    if (rnd() < 0.35) {
      // a short ridge, with room to walk round its ends
      const a = rnd() * Math.PI * 2;
      const l = r(4, 8);
      p.stroke(
        [
          [x - cos(a) * l, y - sin(a) * l],
          [x, y],
          [x + cos(a) * l, y + sin(a) * l + r(-2, 2)],
        ],
        r(1.5, 2.1),
        Terrain.Rock,
        0.3,
        OPEN,
      );
    } else {
      const rr = r(1.1, def.biome === "volcanic" ? 1.8 : 2.4);
      if (def.biome === "desert" || def.biome === "volcanic")
        p.blob(x, y, rr + 1.6, Terrain.Rough, 0.4, [G]);
      p.blob(x, y, rr, Terrain.Rock, 0.4, OPEN);
    }
  }
}

function growWoods(
  { p, w, fl, sub, fromBase }: GrowContext,
  nearEnd: (x: number, y: number, d: number) => boolean,
): void {
  const nf = hash32(sub, saltOf("woods"));
  const nr = hash32(sub, saltOf("rough"));
  const forestCut = 0.8 - 0.1 * fl.forest;
  const roughCut = 0.83 - 0.08 * fl.rough;
  for (let i = 0; i < (S * S) / 2; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    if (
      w.terrain[i] !== G ||
      fromBase(x + 0.5, y + 0.5) < 11 ||
      nearEnd(x + 0.5, y + 0.5, 3)
    )
      continue;
    const f =
      valueNoise(x * 0.09, y * 0.09, nf) * 0.7 +
      valueNoise(x * 0.27, y * 0.27, nf + 1) * 0.3;
    if (f > forestCut) p.set(x, y, Terrain.Forest, [G]);
    else if (
      valueNoise(x * 0.12, y * 0.12, nr) * 0.75 +
        valueNoise(x * 0.4, y * 0.4, nr + 1) * 0.25 >
      roughCut
    )
      p.set(x, y, Terrain.Rough, [G]);
  }
}
