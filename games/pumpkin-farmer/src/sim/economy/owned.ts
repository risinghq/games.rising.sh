// What the farm owns, hires and can afford.
import { type ShopTab } from "../tuning.js";
import type { State } from "../types.js";
import type { ItemId, Owned, ShopId } from "../state.js";
import { CATALOGUE, isHire, isShop, priceOf } from "./catalogue.js";

// The year a purchase made now is for: winter shopping is for next year.
export const forYear = (s: State) =>
  s.clock.phase === "winter" || s.clock.phase === "halloween"
    ? s.clock.year + 1
    : s.clock.year;
// The owned table read by any shop id; Owned narrows each id's own value.
export const ownedBy = (s: State): Partial<Record<ShopId, Owned[ShopId]>> =>
  s.owned;
// Is this item in effect this year? (Slices read it: has(s, 'loft'), has(s, 'compost'), hired(s, 'dez').)
export function has(s: State, id: ShopId, year = s.clock.year) {
  const o = s.owned[id];
  if (!o) return false;
  if (CATALOGUE[id].per === "year") return o === year;
  return true;
}
export function count(s: State, id: ItemId) {
  if (!isShop(id)) return 0;
  const o = s.owned[id];
  return typeof o === "number" && CATALOGUE[id].per !== "year" ? o : o ? 1 : 0;
}
export const hired = (s: State, who: ItemId, year = s.clock.year) =>
  isHire(who) && s.hires[who] === year;
export const canAfford = (s: State, n: number) => s.cash >= n - 1e-9;

// Why an item cannot be bought right now (null if it can).
export function blocker(s: State, id: ItemId) {
  const it = CATALOGUE[id];
  const y = forYear(s);
  if (it.from > y) return `available from year ${it.from}`;
  if (it.where === "winter" && s.clock.phase !== "winter")
    return "in the winter shop";
  if (it.where === "october" && s.clock.phase !== "october")
    return "during the season";
  if (it.where === "grow" && s.clock.phase !== "grow")
    return "during September prep";
  if (it.needs && !s.owned[it.needs])
    return `needs ${CATALOGUE[it.needs].name}`;
  if (it.kind === "hire" && hired(s, id, y)) return "already hired";
  if (it.per === "year" && isShop(id) && has(s, id, y))
    return "already paid this year";
  if (it.per === "once" && count(s, id) >= (it.max || 1)) return "sold out";
  if (!canAfford(s, priceOf(s, id))) return "not enough cash";
  return null;
}
export const shopFor = (s: State, tab?: ShopTab) =>
  Object.values(CATALOGUE).filter(
    (it) => it.from <= forYear(s) && (!tab || it.tab === tab),
  );
