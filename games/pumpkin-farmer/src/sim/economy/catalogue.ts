// The shop catalogue and its prices (design §9).
import {
  T,
  type BrambleRow,
  type ShopPer,
  type ShopRow,
  type ShopTab,
  type ShopWhere,
} from "../tuning.js";
import { keys, tabulate } from "../util.js";
import type { State } from "../types.js";
import type { HireId, ItemId, ShopId } from "../state.js";

// ------------------------------------------------------------ the catalogue (numbers live in T.shop / T.hires)
export interface CatalogueItem {
  id: ItemId;
  kind: "item" | "hire";
  tab: ShopTab;
  per: ShopPer | "season";
  where: ShopWhere;
  max: number;
  price: number;
  from: number;
  needs?: BrambleRow;
  name: string;
  desc: string;
}

const TEXT = {
  row5: ["Clear Row 5", "One more row next year. The bramble had a good run."],
  row6: ["Clear Row 6", "Another row out of the bramble."],
  row7: ["Clear Row 7", "The last of the bramble. The whole patch is yours."],
  wagons: [
    "Wagons +4",
    "Fewer families carrying pumpkins in their arms. Up to 14.",
  ],
  loft: ["Barn loft", "The barn holds 180 instead of 60."],
  irrigation: [
    "Irrigation timer",
    "Waters the patch when it dips under 35%. You still pay the bill.",
  ],
  tape: ["Fancy tape", "Measures to 0.2% instead of 0.6%."],
  hive: [
    "Extra hive",
    "More bees, more honey, a little more yield. Up to 6 hives.",
  ],
  shadeMotor: [
    "Shade motor",
    "Raises the sail when Hal calls heat. Hal is right 80% of the time.",
  ],
  compost: [
    "Compost program",
    "Yield x1.08; bugs and mildew x0.8. Paid each year.",
  ],
  gravel: [
    "Gravel overflow lot",
    `+${T.season.parking.gravel} parking spaces. No sand in anyone's hubcaps.`,
  ],
  soaker: [
    "Soaker hose",
    "The giant holds her water target. No sudden gulps, no split risk from them.",
  ],
  plot2: [
    "Second giant plot",
    "Two giants: sib crosses, selection, two entries.",
  ],
  ring: ["Lifting ring", "Every lift is Perfect (0.3% risk)."],
  floodlights: [
    "Floodlights",
    "Night Watch: every other pair of eyes caught for you.",
  ],
  billboard: [
    "Billboard on Route 46",
    "More families over the ridge all year.",
  ],
  cables: [
    "Soil-heating cables",
    "Transplant and first flower a week earlier; a touch more potential.",
  ],
  clubdb: [
    "Club database",
    "Seed cards show each line's % vs chart and creak rate.",
  ],
  radio: ["Radio spot", "Hal talks you up all weekend. More families."],
  shuttle: [
    "Shuttle from town",
    "A quarter of arrivals from 11:00 need no parking. Per day.",
  ],
  forklift: [
    "Forklift rental",
    "Skip the lift (0.3% risk). Lightly sat on by the Weighmaster.",
  ],
  dez: [
    "Dez, cashier",
    "A raccoon. Rings up 1 family per 8 ticks. No Rush tips. Wanders off.",
  ],
  bea: [
    "Bea, farmhand",
    "A beaver. Overnight restock of 40 plus daytime trips. Never Sundays.",
  ],
  howie: [
    "Howie, parking attendant",
    "A coyote. +4 spaces, road patience x1.3. Howls at cars.",
  ],
  mavis: [
    "Officer Mavis, night guard",
    "A possum (yes, that Mavis). Catches 80% of the Night Watch. Naps.",
  ],
  ladybug: [
    "Ladybug Lady, pest patrol",
    "A fox. Clears bugs and mildew; keeps the bee bonus. Talks to ladybugs.",
  ],
} satisfies Record<ItemId, [name: string, desc: string]>;

function shopItem(id: ShopId): CatalogueItem {
  const n: ShopRow = T.shop[id];
  return {
    id,
    kind: "item",
    tab: n.tab,
    per: n.per ?? "once",
    where: n.where ?? "winter",
    max: n.max ?? 1,
    price: n.price,
    from: n.from,
    needs: n.needs,
    name: TEXT[id][0],
    desc: TEXT[id][1],
  };
}
function hireItem(id: HireId): CatalogueItem {
  const n = T.hires[id];
  return {
    id,
    kind: "hire",
    tab: "hardware",
    per: "season",
    where: "winter",
    max: 1,
    price: n.price,
    from: n.from,
    name: TEXT[id][0],
    desc: TEXT[id][1],
  };
}
export const CATALOGUE: Record<ItemId, CatalogueItem> = {
  ...tabulate(keys(T.shop), shopItem),
  ...tabulate(keys(T.hires), hireItem),
};
export const isItem = (id: string): id is ItemId =>
  Object.hasOwn(CATALOGUE, id);
export const isShop = (id: ItemId): id is ShopId => Object.hasOwn(T.shop, id);
export const isHire = (id: ItemId): id is HireId => Object.hasOwn(T.hires, id);

// [A] the bramble shop price (plan §3.3): every day Pamela grazed a bramble row takes T.mischief.pamela.discountPerDay off
// clearing it, up to discountCap a row ("Row 5 · $620 (Pamela cleared some)" in the winter shop).
export const BRAMBLE_ROW: Record<BrambleRow, number> = {
  row5: 4,
  row6: 5,
  row7: 6,
};
const isBramble = (id: ItemId): id is BrambleRow =>
  Object.hasOwn(BRAMBLE_ROW, id);
export function goatCut(s: State, id: ItemId) {
  if (!isBramble(id)) return 0;
  const PM = T.mischief.pamela;
  return Math.min(
    PM.discountCap,
    (s.mischief.pamela.goatDays[BRAMBLE_ROW[id]] || 0) * PM.discountPerDay,
  );
}
export const priceOf = (s: State, id: ItemId) =>
  Math.max(0, CATALOGUE[id].price - goatCut(s, id));
