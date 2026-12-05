import type { MapDef } from "../maps/def";
import { hash32, saltOf } from "../rand";
import type { Biome } from "../types";
import { BIOME_FLAVOURS } from "./flavour";
import { stream } from "./geometry";
import type { Pt } from "../maps/def";
import { grow, type Grown } from "./grow";
import { RANDOM_MAP_SIZE, randomMapId, seedCode } from "./ids";
import { LAYOUTS } from "./layout";
import { NOUNS, blurbOf } from "./naming";

/** Grow the map for a seed, regrowing with the next attempt's salt until one validates. */
export function generate(biome: Biome, seed: number): MapDef {
  const top = stream(hash32(seed, saltOf("map")));
  const layout = LAYOUTS[Math.floor(top() * LAYOUTS.length)]!;
  const fl = BIOME_FLAVOURS[biome];
  const name = `${fl.names[Math.floor(top() * fl.names.length)]} ${NOUNS[layout][Math.floor(top() * 4)]}`;
  const hq: Pt = [12 + Math.floor(top() * 7), 84 + Math.floor(top() * 7)];
  const def: MapDef = {
    id: randomMapId(biome, seed),
    name,
    biome,
    size: RANDOM_MAP_SIZE,
    blurb: "",
    hq,
    seed,
    uplinks: [],
    dropSites: [],
    starSecs: 720,
    paint() {
      /* random maps carry their finished grid (def.random.terrain) */
    },
  };
  let g: Grown | null = null;
  for (let attempt = 0; attempt < 12 && !g?.ok; attempt++)
    g = grow(def, layout, hash32(seed, attempt, saltOf("try")), false);
  if (!g?.ok) g = grow(def, layout, hash32(seed, saltOf("last resort")), true);
  def.uplinks = g.uplinks;
  def.dropSites = g.dropSites;
  def.blurb = blurbOf(layout, fl, g.facts);
  def.random = {
    seed,
    code: seedCode(seed),
    layout,
    terrain: g.w.terrain.slice(),
  };
  return def;
}
