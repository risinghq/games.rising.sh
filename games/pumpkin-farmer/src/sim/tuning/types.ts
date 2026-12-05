export type Colour = "O" | "S" | "T" | "W";
export type Shape = "tall" | "round" | "flat";
/** A founder line: allele means and the colour weights of its light and heavy haplotypes. */
export interface Founder {
  h: number;
  W: number | [number, number];
  col: Record<string, number>;
  heavyCol: Record<string, number>;
  t: [number, number];
  tgh: number;
  evn: number;
  den: number;
  sizeSd?: number;
  subLines?: number;
  fromYear?: number;
  ferry?: number;
  note?: string;
}
export type FounderId =
  | "vance"
  | "tom"
  | "mavis"
  | "hoot"
  | "vale"
  | "lindqvist"
  | "cove"
  | "mystery";
/** A rival grower's yearly line. */
export interface Rival {
  name: string;
  farm: string;
  species: string;
  W0: number;
  sd: number;
  g: number;
  dq: number;
  beauty?: number;
  boast?: number | null;
  noShow?: number;
  last?: boolean;
  gag?: boolean;
  legitFromYear?: number;
  fromYear?: number;
  attends?: number;
}
/** One species of visiting family: speed and patience multipliers, variety preferences and the species' own quirks. */
export interface SpeciesRow {
  walk: number;
  patience: number;
  prefs: Record<string, number>;
  kids?: number;
  kidMini?: number;
  tips?: [number, number];
  tipFull?: number;
  trucked?: number;
  howlSat?: number;
  photo?: number;
  viral?: number;
  from?: number;
  noWagon?: boolean;
  raftSat?: number;
  swim?: number;
  barkSat?: number;
  seaSat?: number;
  haulOut?: number;
}
/** What a judge weighs: the default weight is 1; Edna scores shape on her own table. */
export interface JudgeRow {
  colour?: number;
  evenness?: number;
  shape?: number;
  symmetry?: number;
  stem?: number;
  shapes?: Record<Shape, number>;
}
export type RivalId =
  | "vance"
  | "tom"
  | "mavis"
  | "hoot"
  | "vale"
  | "raccoons"
  | "lindqvist";

export type Month = "Apr" | "May" | "Jun" | "Jul" | "Aug" | "Sep" | "Oct";
export type PerMonth = Record<Month, number>;

// A keyed table whose rows share one shape V: typed Record<its own keys, V>, so a lookup by its key union is exact and
// a row's optional fields read as optional instead of missing.
export const table =
  <V>() =>
  <K extends string>(rows: Record<K, V>) =>
    rows;

export type FogWord = "Out" | "Patchy" | "In" | "Sulking";
export interface FeedRow {
  cost: number;
  mul: number;
  fromYear?: number;
}
export interface Archetype {
  p: number;
  b: number;
  heatMul?: number;
  sigma?: number;
  rainMul?: number;
}

export type ShopTab = "hardware" | "grange" | "kqsc" | "prep";
// once: bought for good; year: paid each year; weekend, day, use: a consumable, bought again each time.
export type ShopPer = "once" | "year" | "weekend" | "day" | "use";
export type ShopWhere = "winter" | "october" | "grow";
export type BrambleRow = "row5" | "row6" | "row7";
export interface ShopRow {
  tab: ShopTab;
  price: number;
  from: number;
  per?: ShopPer;
  where?: ShopWhere;
  max?: number;
  needs?: BrambleRow;
  [knob: string]: unknown;
}
export interface HireRow {
  price: number;
  from: number;
  [knob: string]: unknown;
}
