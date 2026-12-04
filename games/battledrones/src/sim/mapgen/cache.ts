import type { MapDef } from "../maps/def";
import { generate } from "./generate";
import { parseRandomMapId } from "./ids";

const cache = new Map<string, MapDef>();

/** The generated map for an id (cached), or null if the id is malformed. */
export function randomMapDef(id: string): MapDef | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const p = parseRandomMapId(id);
  if (!p) return null;
  const def = generate(p.biome, p.seed);
  if (cache.size > 32) cache.delete(cache.keys().next().value!);
  cache.set(id, def);
  return def;
}

/** Forget generated maps (tests regrow them to check determinism). */
export const clearRandomMapCache = (): void => cache.clear();
