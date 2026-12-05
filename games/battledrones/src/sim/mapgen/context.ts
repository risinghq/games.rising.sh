import { BUILDINGS } from "../balance";
import { hypot } from "../fmath";
import type { MapDef } from "../maps/def";
import { Painter } from "../maps/painter";
import { createWorld } from "../create-world";
import type { World } from "../types";
import { BIOME_FLAVOURS, type BiomeFlavour } from "./flavour";
import { S, stream } from "./geometry";
import type { Pt } from "../maps/def";

/** What the blurb reports about a grown map. */
export interface Facts {
  bridges: number;
  fords: number;
  crystals: string;
  extra: string;
}

/** The state every growth phase shares: the scratch world, its Painter and the pass's random stream. */
export interface GrowContext {
  def: MapDef;
  fl: BiomeFlavour;
  w: World;
  p: Painter;
  rnd: () => number;
  /** A float in [a, b) from the stream. */
  r: (a: number, b: number) => number;
  /** The pass's salt: every hash in the pass derives from it. */
  sub: number;
  /** Blue's HQ centre. */
  bc: Pt;
  /** Distance to the nearer HQ. */
  fromBase: (x: number, y: number) => number;
  facts: Facts;
}

export function newContext(def: MapDef, sub: number): GrowContext {
  const w = createWorld(S, S);
  const rnd = stream(sub);
  const hs = BUILDINGS.hq.size;
  const bc: Pt = [def.hq[0] + hs / 2, def.hq[1] + hs / 2];
  const rc: Pt = [S - bc[0], S - bc[1]];
  return {
    def,
    fl: BIOME_FLAVOURS[def.biome],
    w,
    p: new Painter(w, sub),
    rnd,
    r: (a, b) => a + rnd() * (b - a),
    sub,
    bc,
    fromBase: (x, y) =>
      Math.min(hypot(x - bc[0], y - bc[1]), hypot(x - rc[0], y - rc[1])),
    facts: { bridges: 0, fords: 0, crystals: "", extra: "" },
  };
}
