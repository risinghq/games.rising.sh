// Season state: the farmer, the road, families, cars and the day's totals.
import type { Rng } from "./core.js";

export interface SeasonFarmerTarget {
  x: number;
  z: number;
}

export interface SeasonFarmerTask {
  k: string;
  to: string | null;
  row: number | null;
  fam: number | null;
  want: string | null;
  v: string | null;
  id: string | null;
  on: boolean | null;
  ev: string | null;
  plot: number | null;
  step: number;
  wait: number;
}

export interface SeasonFarmerHome {
  x: number;
  z: number;
}

export interface SeasonFarmer {
  x: number;
  z: number;
  heading: number;
  target: SeasonFarmerTarget | null;
  busy: boolean;
  at: string | null;
  tasks: SeasonFarmerTask[];
  path: number[][];
  pi: number;
  carry: string | null;
  home: SeasonFarmerHome;
  since: number;
}

export interface SeasonParking {
  used: number;
  cap: number;
  main: number;
  beach: number;
  beachOpen: boolean;
}

export interface SeasonRoad {
  q: number;
  turned: number;
  cars: { e: CrowdEntry; pat: number }[];
}

export interface SeasonWagonsStray {
  id: string;
  x: number;
  z: number;
  lesson: boolean;
}

export interface SeasonWagons {
  total: number;
  free: number;
  strays: SeasonWagonsStray[];
}

export interface SeasonGran {
  t: number;
  direct: boolean;
}

export interface SeasonDez {
  t: number;
  away: boolean;
}

export interface SeasonYou {
  buffer: number;
  rush: number;
  last: number;
  auto: number;
}

export interface SeasonReview {
  stars: number;
  species: string;
  text: string;
  cause: string;
  d: number;
  m: number;
}

export interface SeasonNext {
  viral: number;
  backfire: number;
}

export interface SeasonDayBest {
  score: number;
  text: string;
}

export interface SeasonDay {
  d: number;
  rStart: number;
  n: number;
  sched: CrowdEntry[];
  ptr: number;
  arrived: number;
  served: number;
  byYou: number;
  turned: number;
  walkoffs: number;
  queued: number;
  halSkipped: number;
  rev: number;
  byV: Record<string, number>;
  tips: number;
  honey: number;
  starsSum: number;
  starsN: number;
  photo5: number;
  low: number;
  best: SeasonDayBest | null;
  firstBad: boolean;
  golden: boolean;
  acts: number;
  maxRush: number;
  howl: number;
  howlAt: number;
  fetches: number;
  rafts: number;
  soldOut: number[];
}

export interface SeasonTotalsWeekday {
  families: number;
  amt: number;
}

export interface SeasonTotalsBind {
  supply: number;
  checkout: number;
  wagons: number;
  parking: number;
  road: number;
}

export interface SeasonTotals {
  families: number;
  served: number;
  turned: number;
  walkoffs: number;
  weekday: SeasonTotalsWeekday;
  revenue: number;
  byV: Record<string, number>;
  tips: number;
  honey: number;
  starsSum: number;
  starsN: number;
  rStart: number;
  buzzPeak: number;
  goatAte: number;
  uturnDays: number;
  bind: SeasonTotalsBind;
  acts: number[];
  conc: number[];
  fetched: number;
  rushTips: number;
  rafts: number;
  raftDays: number;
  why: Record<string, number>;
  starsHist: number[];
}

export interface SeasonCensus {
  on: number;
  gawk: number;
  possums: number;
  want?: number;
}

// One planned arrival: the game-minute, the crowd index its dice come from, the species, a scripted visit.
export type CrowdEntry = [
  minute: number,
  i: number,
  species: string,
  script?: string | null,
];

export interface FamilyWant {
  v: string;
  kid: boolean;
  k: number;
  st: string;
  got: string | null;
}
export interface FamilyKid {
  v: string | null;
  got: boolean;
  hop: number;
}
export interface FamilyBubble {
  v: string | null;
  kind: string;
  t: number;
  held: number;
  t0: number;
  looked: boolean;
}
export interface FamilyCartItem {
  v: string;
  soft: boolean;
  tr: boolean;
  kid: boolean;
}
export interface FamilyResume {
  state: string;
  go: string | null;
  t: number;
}

/** What the path walker moves: a family, or your farmer (the one with tasks). */
export interface Walker {
  x: number;
  z: number;
  heading: number;
  path: number[][];
  pi: number;
  target: { x: number; z: number } | null;
  kerb?: boolean;
  tasks?: SeasonFarmerTask[];
}

// A visiting family, from its car to the till and back (sim/season.ts).
export interface Family {
  id: number;
  species: string;
  type: string;
  state: string;
  x: number;
  z: number;
  heading: number;
  path: number[][];
  pi: number;
  target: { x: number; z: number } | null;
  spd: number;
  wants: FamilyWant[];
  kids: FamilyKid[];
  want: string | null;
  bubble: FamilyBubble | null;
  cart: FamilyCartItem[];
  sat: number;
  why: Record<string, number>;
  rows: number[];
  fulls: number[];
  t: number;
  wait: number;
  pat: number;
  park: string;
  wagon: number;
  noWagon: boolean;
  dets: string[];
  rng: Rng;
  arr: number;
  script: string | null;
  joey: boolean;
  carpool: boolean;
  raft: number;
  dead: boolean;
  golden: boolean;
  bubbled: boolean;
  fort: number;
  near: boolean;
  kerb: boolean;
  car: number | null;
  go: string | null;
  row: number;
  noticed: boolean;
  stars: number;
  resume: FamilyResume | null;
}

// A car on the road (sim/traffic.ts): its route r, distance s along it, speed v and the space it holds.
export interface Car {
  id: number;
  fam: number;
  k: string;
  r: string;
  s: number;
  v: number;
  slot: number;
  wait: number;
  t: number;
  q: number;
  bx: number;
  bz: number;
}

export interface SeasonPuff {
  x: number;
  z: number;
  until: number;
}
export interface SeasonGoat {
  x: number;
  z: number;
  row: number;
  ate: number;
  shoo: number;
  t: number;
}
export interface SeasonRunaway {
  x: number;
  z: number;
  v: string;
  end: number;
}
export interface SeasonDecorator {
  v: string;
  n: number;
  due: string;
  mul: number;
  state: string;
}
export interface SeasonPanic {
  y: number;
  n: number;
  sold: number;
  amt: number;
}

export interface Season {
  families: Family[];
  queue: number[];
  seq: number;
  cars: Car[];
  carSeq: number;
  fogSeq: number;
  farmer: SeasonFarmer;
  parking: SeasonParking;
  road: SeasonRoad;
  wagons: SeasonWagons;
  gran: SeasonGran;
  dez: SeasonDez;
  you: SeasonYou;
  tier: string;
  shuttleOn: boolean;
  radioW: number;
  halUntil: number;
  golden: boolean;
  puffs: SeasonPuff[];
  goat: SeasonGoat | null;
  runaway: SeasonRunaway | null;
  whale: { end: number } | null;
  closed: Record<string, number>;
  reviews: SeasonReview[];
  next: SeasonNext;
  viralW: number;
  oldTimerW: number;
  decorator: SeasonDecorator | null;
  panic: SeasonPanic | null;
  day: SeasonDay;
  totals: SeasonTotals;
  acts: number[];
  bea: number;
  census: SeasonCensus;
  recentLines?: string[];
  soldOutNoon?: number;
  shuttlePlan?: boolean;
  radioPlan?: boolean;
  goatLogged?: boolean;
  /** switches the season off for this year (no crowd, weekday sales or overnight restock): balance harnesses bring their own demand */
  offstage?: boolean;
}
