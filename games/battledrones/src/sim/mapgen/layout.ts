import { cos, hypot, sin } from "../fmath";
import { Terrain } from "../types";
import type { GrowContext } from "./context";
import { C, G, S, curve } from "./geometry";
import type { Pt } from "../maps/def";

/** The layout archetypes (RandomMapInfo.layout). */
export const LAYOUTS = [
  "crossing",
  "twin-rivers",
  "lake",
  "canyon",
  "fork",
  "badlands",
] as const;
export type Layout = (typeof LAYOUTS)[number];

export interface River {
  pts: Pt[];
  w: number;
  /** Bridges to throw across it (blue-side half; the Painter mirrors each). */
  bridges: number;
  /** It runs into the centre: a bridge there is its own mirror. */
  centre: boolean;
}

/** The water (and the canyon's rock) a layout laid down. */
export interface Water {
  rivers: River[];
  /** Radius of the central lake, 0 when there is none. */
  lakeR: number;
  /** The canyon's rock spine. */
  spine: Pt[] | null;
  /** Gaps in the spine. */
  passes: Pt[];
}

const SHORE = [G, Terrain.Rough, Terrain.Forest];

/** The layout's bones, then banks, ponds and oases dressed for the biome. */
export function layWater(ctx: GrowContext, layout: Layout): Water {
  const water = laySkeleton(ctx, layout);
  dressRivers(ctx, water.rivers);
  if (layout === "canyon")
    for (const q of water.passes)
      ctx.p.blob(q[0], q[1], ctx.r(2.8, 3.6), G, 0.2, [Terrain.Rock]);
  if (water.lakeR) dressLake(ctx, water.lakeR);
  scatterPonds(
    ctx,
    layout === "twin-rivers" ? [[C, C, ctx.r(2.5, 4)]] : [],
    water.lakeR,
  );
  return water;
}

function laySkeleton(ctx: GrowContext, layout: Layout): Water {
  const { p, rnd, r, sub, bc, fl, fromBase } = ctx;
  const rw = () => r(fl.river[0], fl.river[1]);
  const water: Water = { rivers: [], lakeR: 0, spine: null, passes: [] };
  const { rivers, passes } = water;
  switch (layout) {
    case "crossing": {
      const e: Pt = rnd() < 0.5 ? [r(10, 42), -3] : [-3, r(10, 42)];
      rivers.push({
        pts: curve(
          [e, [(e[0] + C) / 2 + r(-6, 6), (e[1] + C) / 2 + r(-6, 6)], [C, C]],
          r(4, 8),
          sub,
        ),
        w: rw() + 0.6,
        bridges: 2,
        centre: rnd() < 0.6,
      });
      break;
    }
    case "twin-rivers": {
      // an arc round blue's base, edge to edge, ~35 tiles out (red's is its mirror)
      const R = r(33, 38);
      const ctrl: Pt[] = [[-3, bc[1] - R + r(-3, 2)]];
      for (let a = -95; a <= 5; a += 25) {
        const rr = R + r(-3, 3);
        ctrl.push([
          bc[0] + rr * cos((a * Math.PI) / 180),
          bc[1] + rr * sin((a * Math.PI) / 180),
        ]);
      }
      ctrl.push([bc[0] + R + r(-2, 3), S + 3]);
      rivers.push({
        pts: curve(ctrl, r(2, 4), sub),
        w: rw() - 0.4,
        bridges: 3,
        centre: false,
      });
      break;
    }
    case "lake": {
      water.lakeR = r(9, 12.5);
      p.blob(C, C, water.lakeR, Terrain.Water, 0.22);
      const e: Pt = rnd() < 0.5 ? [r(6, 30), -3] : [-3, r(6, 30)];
      rivers.push({
        pts: curve(
          [e, [C - water.lakeR * 0.7, C - water.lakeR * 0.7]],
          r(3, 6),
          sub,
        ),
        w: rw() - 0.3,
        bridges: 2,
        centre: false,
      });
      break;
    }
    case "canyon": {
      const spine = curve(
        [
          [-3, -3],
          [r(20, 30), r(20, 30)],
          [C, C],
        ],
        r(4, 7),
        sub,
      );
      water.spine = spine;
      const sw = r(3, 4.2);
      p.stroke(spine, sw + 4, Terrain.Rough, 0.4, [G]);
      p.stroke(spine, sw, Terrain.Rock, 0.35);
      // the passes: one at the centre (its own mirror) or two per side
      const at = rnd() < 0.5 ? [0.45] : [0.3, 0.68];
      if (rnd() < 0.6 || at.length === 1) passes.push([C, C]);
      for (const f of at)
        passes.push(spine[Math.floor(f * (spine.length - 1))]!);
      // a stream from the west edge into the spine's foot
      const foot = spine[Math.floor(r(0.35, 0.6) * (spine.length - 1))]!;
      rivers.push({
        pts: curve(
          [
            [-3, r(36, 52)],
            [foot[0] - 2, foot[1] + 3],
          ],
          r(3, 5),
          sub,
        ),
        w: rw() * 0.7,
        bridges: 2,
        centre: false,
      });
      break;
    }
    case "fork": {
      const F: Pt = [r(24, 34), r(24, 34)];
      rivers.push({
        pts: curve([[-3, r(22, 40)], F], r(2, 4), sub),
        w: rw(),
        bridges: 1,
        centre: false,
      });
      rivers.push({
        pts: curve([F, [C, C]], r(3, 6), sub + 1),
        w: rw(),
        bridges: 1,
        centre: rnd() < 0.5,
      });
      rivers.push({
        pts: curve([F, [r(36, 56), -3]], r(2, 4), sub + 2),
        w: rw() * 0.85,
        bridges: 1,
        centre: false,
      });
      break;
    }
    case "badlands": {
      const e: Pt = rnd() < 0.5 ? [r(14, 40), -3] : [-3, r(14, 40)];
      rivers.push({
        pts: curve([e, [C, C]], r(6, 10), sub),
        w: rw() * 0.75,
        bridges: 2,
        centre: rnd() < 0.5,
      });
      // mesas: rock tables ringed by scree
      for (let i = 0, n = 6 + Math.floor(rnd() * 4); i < n; i++) {
        const x = r(6, S - 6);
        const y = r(6, C + 10);
        const rr = r(2.4, 4.6);
        if (fromBase(x, y) < 16 + rr) continue;
        p.blob(x, y, rr + 2, Terrain.Rough, 0.35, [G]);
        p.blob(x, y, rr, Terrain.Rock, 0.35);
      }
      break;
    }
  }
  return water;
}

function dressRivers({ p, fl }: GrowContext, rivers: River[]): void {
  for (const rv of rivers) {
    if (fl.bank !== null)
      p.stroke(rv.pts, rv.w + (fl.rim + fl.bankW) * 2, fl.bank, 0.4, SHORE);
    if (fl.rim)
      p.stroke(rv.pts, rv.w + fl.rim * 2, Terrain.Shallows, 0.3, SHORE);
    p.stroke(rv.pts, rv.w, Terrain.Water, 0.22, [
      ...SHORE,
      Terrain.Shallows,
      Terrain.Rock,
    ]);
  }
}

function dressLake({ p, fl, def }: GrowContext, lakeR: number): void {
  if (fl.rim) p.blob(C, C, lakeR + fl.rim + 0.6, Terrain.Shallows, 0.22, SHORE);
  if (fl.bank !== null) p.blob(C, C, lakeR + fl.rim + 2.2, fl.bank, 0.3, [G]);
  p.blob(C, C, lakeR, Terrain.Water, 0.22);
  if (def.biome === "tropical" && lakeR > 10)
    p.blob(C, C, lakeR - 4, Terrain.Deep, 0.15, [Terrain.Water]); // a blue hole, ringed by hover-safe water
}

/** Ponds (oases in the desert) away from the bases and the lake; `ponds` are ones the layout asked for. */
function scatterPonds(
  { p, fl, def, rnd, r, fromBase }: GrowContext,
  ponds: [number, number, number][],
  lakeR: number,
): void {
  const desert = def.biome === "desert";
  const nPonds = (desert ? 2 : 1) + Math.floor(rnd() * 2);
  for (let i = 0; i < nPonds; i++)
    ponds.push([r(8, S - 8), r(8, C + 6), r(1.6, 2.8)]);
  for (const [x, y, rr] of ponds) {
    if (
      fromBase(x, y) < 16 + rr ||
      (lakeR && hypot(x - C, y - C) < lakeR + 8 && x !== C)
    )
      continue;
    const bank =
      desert || def.biome === "tropical"
        ? Terrain.Forest
        : fl.rim
          ? Terrain.Shallows
          : (fl.bank ?? Terrain.Rough);
    p.blob(x, y, rr + (desert ? 2.2 : 1.6), bank, 0.35, [G, Terrain.Rough]);
    p.blob(x, y, rr, Terrain.Water, 0.3, [
      G,
      Terrain.Rough,
      Terrain.Forest,
      Terrain.Shallows,
    ]);
  }
}
