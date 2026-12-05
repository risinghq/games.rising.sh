// The catalogue and its per-pass lists, cached per module set.
import type { SimModule, DirectorEvent } from "../types.js";
import { OWN } from "./own.js";

// ------------------------------------------------------------ helpers
export type Modules = readonly SimModule[];
const catCache = new WeakMap<Modules, DirectorEvent[]>();
export function catalogue(modules: Modules) {
  let list = catCache.get(modules);
  if (!list) {
    list = [...OWN];
    for (const m of modules)
      if (m.id !== "events") list.push(...(m.events ?? []));
    const seen = new Set<string>();
    for (const e of list) {
      if (seen.has(e.id)) throw new Error(`events: duplicate id ${e.id}`);
      seen.add(e.id);
    }
    catCache.set(modules, list);
  }
  return list;
}
// The director's pass lists: the catalogue's 'day' and 'tick' entries (chains fire from their parents), in catalogue order.
export type Pass = "day" | "tick";
const passCache = new WeakMap<Modules, Record<Pass, DirectorEvent[]>>();
export function passList(modules: Modules, per: Pass) {
  let lists = passCache.get(modules);
  if (!lists) {
    lists = { day: [], tick: [] };
    for (const ev of catalogue(modules))
      if (ev.cls !== "chain" && ev.cls !== "delight")
        lists[ev.per ?? "day"].push(ev); // [A] delights: the lane
    passCache.set(modules, lists);
  }
  return lists[per];
}
