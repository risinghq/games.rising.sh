// Money and what it buys: loans, the ledger, shop items and hires.
import type { T } from "../tuning.js";

export interface Loan {
  owed: number;
  total: number;
  repaidPct: number;
  warned: boolean;
  /** year * 400 + day of the last mid-season loan */
  lentOn?: number;
}

export interface LedgerYear {
  y: number;
  cashStart: number;
  income: Record<string, number>;
  expense: Record<string, number>;
}

export interface LedgerHistory {
  year: number;
  income: Record<string, number>;
  expense: Record<string, number>;
  net: number;
  cashStart: number;
  cashEnd: number;
}

export interface Ledger {
  year: LedgerYear;
  history: LedgerHistory[];
}

export type ShopId = keyof typeof T.shop;
export type HireId = keyof typeof T.hires;
export type ItemId = ShopId | HireId;

/** The last purchase of a consumable: year, day, and how many bought so far. */
export interface Consumable {
  y: number;
  d: number;
  n: number;
}

/** What the farm owns. A once item is true or a count (max > 1), a yearly one the year paid for. */
export interface Owned extends Partial<
  Record<ShopId, true | number | Consumable>
> {
  row5?: true;
  row6?: true;
  row7?: true;
  wagons?: number;
  loft?: true;
  irrigation?: true;
  tape?: true;
  hive?: number;
  shadeMotor?: true;
  compost?: number;
  gravel?: true;
  soaker?: true;
  plot2?: true;
  ring?: true;
  floodlights?: true;
  billboard?: number;
  cables?: true;
  clubdb?: true;
  radio?: Consumable;
  shuttle?: Consumable;
  forklift?: Consumable;
}

/** The year each hand is hired for. */
export type Hires = Partial<Record<HireId, number>>;
